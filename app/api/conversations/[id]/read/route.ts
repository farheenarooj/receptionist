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
    .update({ staff_last_read_at: new Date().toISOString() })
    .eq("id", id)
    .eq("business_id", session.businessId);

  return Response.json({ ok: true });
}
