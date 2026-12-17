import { getStaffSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getStaffSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const admin = createAdminClient();

  await admin
    .from("conversations")
    .update({ status: "active", assigned_to: null })
    .eq("id", id)
    .eq("business_id", session.businessId);

  await admin
    .from("escalations")
    .update({ status: "resolved" })
    .eq("conversation_id", id)
    .eq("business_id", session.businessId)
    .eq("status", "open");

  return Response.json({ ok: true });
}
