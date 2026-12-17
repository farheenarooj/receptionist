import { z } from "zod";
import { getStaffSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

const ReplySchema = z.object({
  text: z.string().min(1).max(2000),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getStaffSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const body = ReplySchema.safeParse(await req.json());
  if (!body.success) {
    return Response.json({ error: "Invalid message" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: conv } = await admin
    .from("conversations")
    .select("id")
    .eq("id", id)
    .eq("business_id", session.businessId)
    .maybeSingle();

  if (!conv) return Response.json({ error: "Not found" }, { status: 404 });

  const nowIso = new Date().toISOString();
  const { data: msg, error } = await admin
    .from("messages")
    .insert({
      conversation_id: id,
      role: "human",
      author_id: session.userId,
      content: [{ type: "text", text: body.data.text.trim() }],
    })
    .select("*")
    .single();

  if (error || !msg) {
    return Response.json({ error: "Failed to send reply" }, { status: 500 });
  }

  await admin
    .from("conversations")
    .update({
      status: "escalated",
      assigned_to: session.userId,
      last_message_at: nowIso,
      staff_last_read_at: nowIso,
    })
    .eq("id", id);

  return Response.json({ ok: true, message: msg });
}
