import { z } from "zod";
import { getStaffSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

const PatchLeadSchema = z.object({
  status: z.enum(["new", "handled"]),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getStaffSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const body = PatchLeadSchema.safeParse(await req.json());
  if (!body.success) return Response.json({ error: "Invalid payload" }, { status: 400 });

  const admin = createAdminClient();
  const { error } = await admin
    .from("leads")
    .update({ status: body.data.status })
    .eq("id", id)
    .eq("business_id", session.businessId);

  if (error) return Response.json({ error: "Failed to update" }, { status: 500 });
  return Response.json({ ok: true });
}
