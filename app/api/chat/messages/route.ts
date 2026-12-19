import { z } from "zod";
import { createAdminClient, hasAdminConfig } from "@/lib/supabase/admin";

const QuerySchema = z.object({
  sessionId: z.string().uuid(),
  after: z.string().datetime({ offset: true }).optional(),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const parsed = QuerySchema.safeParse({
    sessionId: searchParams.get("sessionId"),
    after: searchParams.get("after") ?? undefined,
  });

  if (!parsed.success) {
    return Response.json({ error: "Invalid query parameters." }, { status: 400 });
  }

  const { sessionId, after } = parsed.data;
  if (!hasAdminConfig()) {
    return Response.json({ error: "Staff messaging is unavailable in demo mode." }, { status: 503 });
  }
  const admin = createAdminClient();

  const { data: conv } = await admin
    .from("conversations")
    .select("id, status")
    .eq("session_id", sessionId)
    .maybeSingle();

  if (!conv) {
    return Response.json({ status: "active", messages: [] });
  }

  let msgQuery = admin
    .from("messages")
    .select("id, role, content, created_at")
    .eq("conversation_id", conv.id)
    .eq("role", "human")
    .order("created_at", { ascending: true });

  if (after) {
    msgQuery = msgQuery.gt("created_at", after);
  }

  const { data: messages } = await msgQuery;

  return Response.json({
    status: conv.status,
    messages: messages ?? [],
  });
}
