import { getStaffSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getStaffSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const admin = createAdminClient();

  const { data: conversation } = await admin
    .from("conversations")
    .select("*")
    .eq("id", id)
    .eq("business_id", session.businessId)
    .maybeSingle();

  if (!conversation) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const [{ data: messages }, { data: bookings }, { data: escalations }] =
    await Promise.all([
      admin
        .from("messages")
        .select("*")
        .eq("conversation_id", id)
        .order("created_at", { ascending: true }),
      admin
        .from("bookings")
        .select("*, services(name)")
        .eq("conversation_id", id)
        .order("created_at", { ascending: false }),
      admin
        .from("escalations")
        .select("*")
        .eq("conversation_id", id)
        .order("created_at", { ascending: false }),
    ]);

  return Response.json({
    conversation,
    messages: messages ?? [],
    bookings: bookings ?? [],
    escalations: escalations ?? [],
  });
}
