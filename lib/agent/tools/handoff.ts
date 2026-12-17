import { tool } from "ai";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email";
import type { BusinessContext } from "@/lib/agent/prompt";

export function createHandoffTools(params: {
  business: BusinessContext;
  conversationId: string;
}) {
  const { business, conversationId } = params;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  return {
    take_message: tool({
      description:
        "Save a message or callback request for the business owner when you cannot answer or book.",
      inputSchema: z.object({
        name: z.string().min(2).max(100),
        contact: z.string().min(5).max(120),
        message: z.string().min(5).max(1000),
      }),
      execute: async ({ name, contact, message }) => {
        const admin = createAdminClient();
        const { data, error } = await admin
          .from("leads")
          .insert({
            business_id: business.id,
            conversation_id: conversationId,
            name,
            contact,
            message,
            status: "new",
          })
          .select("id")
          .single();

        if (error || !data) {
          return {
            ok: false,
            error: { code: "INTERNAL", message: "Could not save your message." },
          };
        }

        await admin
          .from("conversations")
          .update({ visitor_name: name, visitor_contact: contact })
          .eq("id", conversationId);

        if (business.notify_email) {
          await sendEmail({
            to: business.notify_email,
            subject: `New message from ${name}`,
            text: `Name: ${name}\nContact: ${contact}\nMessage: ${message}\n\nView in dashboard: ${appUrl}/dashboard/messages`,
          });
        }

        return { ok: true, data: { message_id: data.id } };
      },
    }),

    escalate_to_human: tool({
      description:
        "Escalate the conversation to a human staff member when requested or when the assistant cannot resolve the issue.",
      inputSchema: z.object({
        reason: z.enum([
          "user_request",
          "frustrated",
          "sensitive_topic",
          "tool_failure",
          "other",
        ]),
        summary: z.string().max(500),
      }),
      execute: async ({ reason, summary }) => {
        const admin = createAdminClient();
        const { data, error } = await admin
          .from("escalations")
          .insert({
            business_id: business.id,
            conversation_id: conversationId,
            reason,
            summary,
            status: "open",
          })
          .select("id")
          .single();

        if (error || !data) {
          return {
            ok: false,
            error: { code: "INTERNAL", message: "Could not escalate right now." },
          };
        }

        await admin
          .from("conversations")
          .update({ status: "escalated", summary })
          .eq("id", conversationId);

        if (business.notify_email) {
          await sendEmail({
            to: business.notify_email,
            subject: `Escalation (${reason}) - ${business.name}`,
            text: `Reason: ${reason}\nSummary: ${summary}\n\nReply in inbox: ${appUrl}/dashboard/inbox/${conversationId}`,
          });
        }

        return { ok: true, data: { escalation_id: data.id } };
      },
    }),
  };
}
