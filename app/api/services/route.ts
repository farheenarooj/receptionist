import { z } from "zod";
import { getStaffSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

const CreateServiceSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().max(300).optional(),
  duration_minutes: z.number().int().min(5).max(480),
  buffer_minutes: z.number().int().min(0).max(120).default(0),
  price_text: z.string().max(50).optional(),
});

const PatchServiceSchema = z.object({
  id: z.string().uuid(),
  active: z.boolean(),
});

export async function POST(req: Request) {
  const session = await getStaffSession();
  if (!session || session.role !== "owner") {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = CreateServiceSchema.safeParse(await req.json());
  if (!body.success) return Response.json({ error: "Invalid payload" }, { status: 400 });

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("services")
    .insert({
      business_id: session.businessId,
      name: body.data.name,
      description: body.data.description ?? null,
      duration_minutes: body.data.duration_minutes,
      buffer_minutes: body.data.buffer_minutes,
      price_text: body.data.price_text ?? null,
      active: true,
    })
    .select("*")
    .single();

  if (error) return Response.json({ error: "Failed to create service" }, { status: 500 });
  return Response.json({ ok: true, service: data });
}

export async function PATCH(req: Request) {
  const session = await getStaffSession();
  if (!session || session.role !== "owner") {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = PatchServiceSchema.safeParse(await req.json());
  if (!body.success) return Response.json({ error: "Invalid payload" }, { status: 400 });

  const admin = createAdminClient();
  const { error } = await admin
    .from("services")
    .update({ active: body.data.active })
    .eq("id", body.data.id)
    .eq("business_id", session.businessId);

  if (error) return Response.json({ error: "Failed to update service" }, { status: 500 });
  return Response.json({ ok: true });
}
