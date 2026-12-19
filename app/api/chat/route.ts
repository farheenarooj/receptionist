import crypto from "node:crypto";
import {
  streamText,
  convertToModelMessages,
  stepCountIs,
  type UIMessage,
} from "ai";
import { google } from "@ai-sdk/google";
import { z } from "zod";
import { createAdminClient, hasAdminConfig } from "@/lib/supabase/admin";
import { demoReply, textReply } from "@/lib/agent/dental-demo";
import { getDefaultBusinessAndServices } from "@/lib/business";
import { buildSystemPrompt, PROMPT_VERSION } from "@/lib/agent/prompt";
import { createReceptionistTools } from "@/lib/agent/tools";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { checkChatRateLimit } from "@/lib/rate-limit";

export const maxDuration = 60;

const ChatRequestSchema = z.object({
  sessionId: z.string().uuid(),
  messages: z.array(z.any()).min(1).max(60),
  turnstileToken: z.string().optional(),
});

function extractTextFromUIMessage(msg: UIMessage): string {
  if (!Array.isArray(msg?.parts)) return "";
  return msg.parts
    .filter((p): p is { type: "text"; text: string } => p?.type === "text" && typeof p.text === "string")
    .map((p) => p.text)
    .join("");
}

export async function POST(req: Request) {
  const rawBody = await req.text();
  if (rawBody.length > 20 * 1024) {
    return Response.json(
      { error: "Request body too large." },
      { status: 413 },
    );
  }

  let parsedBody: z.infer<typeof ChatRequestSchema>;
  try {
    parsedBody = ChatRequestSchema.parse(JSON.parse(rawBody));
  } catch {
    return Response.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const { sessionId, messages, turnstileToken } = parsedBody;
  const uiMessages = messages as UIMessage[];
  const lastMsg = uiMessages[uiMessages.length - 1];
  const lastUserText = lastMsg?.role === "user" ? extractTextFromUIMessage(lastMsg) : "";

  if (!lastUserText.trim()) {
    return Response.json({ error: "Please enter a message." }, { status: 400 });
  }

  if (lastUserText.length > 1000) {
    return Response.json(
      { error: "Message exceeds 1,000 character limit." },
      { status: 400 },
    );
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "127.0.0.1";

  const rate = await checkChatRateLimit(sessionId, ip);
  if (!rate.allowed) {
    return Response.json(
      { error: "Too many messages. Please wait a moment and try again." },
      {
        status: 429,
        headers: rate.retryAfterSeconds
          ? { "Retry-After": String(rate.retryAfterSeconds) }
          : undefined,
      },
    );
  }

  if (!hasAdminConfig()) {
    if (!(await verifyTurnstileToken(turnstileToken, ip))) {
      return Response.json({ error: "Bot verification failed." }, { status: 403 });
    }
    const history = uiMessages.slice(-10)
      .filter(m => m?.role === "user" || m?.role === "assistant")
      .map(m => ({ role: m.role as "user" | "assistant", content: extractTextFromUIMessage(m) }))
      .filter(m => m.content.trim());
    return demoReply(history);
  }

  const admin = createAdminClient();
  const context = await getDefaultBusinessAndServices().catch(() => null);
  if (!context) {
    console.error("[chat] Clinic lookup failed. Check Supabase connectivity and business configuration.");
    return textReply("I can’t reach the clinic right now. Please try again later. No appointment was made.");
  }
  const { business, services } = context;

  // Upsert conversation by sessionId
  const { data: existingConv } = await admin
    .from("conversations")
    .select("id, status, visitor_ip_hash")
    .eq("session_id", sessionId)
    .eq("business_id", business.id)
    .maybeSingle();

  let conversationId = existingConv?.id;
  let conversationStatus = existingConv?.status ?? "active";

  if (!conversationId) {
    const turnstileOk = await verifyTurnstileToken(turnstileToken, ip);
    if (!turnstileOk) {
      return Response.json(
        { error: "Bot verification failed." },
        { status: 403 },
      );
    }

    const ipHash = crypto.createHash("sha256").update(ip).digest("hex");
    const { data: created, error: convErr } = await admin
      .from("conversations")
      .insert({
        business_id: business.id,
        session_id: sessionId,
        status: "active",
        prompt_version: PROMPT_VERSION,
        visitor_ip_hash: ipHash,
      })
      .select("id, status")
      .single();

    if (convErr || !created) {
      return Response.json(
        { error: "Could not start conversation." },
        { status: 500 },
      );
    }
    conversationId = created.id;
    conversationStatus = created.status;
  }

  // Persist latest user message
  if (lastMsg?.role === "user") {
    await admin.from("messages").insert({
      conversation_id: conversationId,
      role: "user",
      content: lastMsg.parts ?? [{ type: "text", text: lastUserText }],
    });
    await admin
      .from("conversations")
      .update({ last_message_at: new Date().toISOString() })
      .eq("id", conversationId);
  }

  // Human takeover mode: skip LLM when escalated
  if (conversationStatus === "escalated") {
    return textReply("This conversation is with the clinic team.");
  }

  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    return Response.json(
      {
        error: "Assistant is not configured yet (missing GOOGLE_GENERATIVE_AI_API_KEY).",
      },
      { status: 503 },
    );
  }

  const system = buildSystemPrompt(business, services);
  const tools = createReceptionistTools({
    business,
    services,
    conversationId,
  });

  const modelId = process.env.LLM_MODEL || "gemini-3.5-flash-lite";

  const result = streamText({
    model: google(modelId),
    system,
    messages: await convertToModelMessages(uiMessages),
    tools,
    temperature: 0.3,
    maxOutputTokens: 500,
    stopWhen: stepCountIs(5),
    onFinish: async ({ response }) => {
      try {
        const assistantMessages = response.messages.filter(
          (m) => m.role === "assistant" || m.role === "tool",
        );
        if (assistantMessages.length > 0) {
          await admin.from("messages").insert(
            assistantMessages.map((m) => ({
              conversation_id: conversationId,
              role: m.role,
              content: m.content,
            })),
          );
          await admin
            .from("conversations")
            .update({ last_message_at: new Date().toISOString() })
            .eq("id", conversationId);
        }
      } catch (err) {
        console.error("[chat:onFinish:persist]", err);
      }
    },
  });

  return result.toUIMessageStreamResponse();
}
