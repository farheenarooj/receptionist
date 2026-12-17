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

  const { error } = await admin
    .from("conversations")
    .update({
      status: "escalated",
      assigned_to: session.userId,
      staff_last_read_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("business_id", session.businessId);

  if (error) return Response.json({ error: "Failed to take over" }, { status: 500 });
  return Response.json({ ok: true });
}
