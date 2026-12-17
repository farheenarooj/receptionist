import { z } from "zod";
import { getStaffSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

const SettingsSchema = z.object({
  name: z.string().min(2).max(120),
  assistant_name: z.string().min(1).max(60),
  timezone: z.string().min(2).max(80),
  min_notice_minutes: z.number().int().min(0).max(10080),
  max_advance_days: z.number().int().min(1).max(365),
  google_calendar_id: z.string().max(200).nullable().optional(),
  notify_email: z.string().email().nullable().optional(),
});

export async function PATCH(req: Request) {
  const session = await getStaffSession();
  if (!session || session.role !== "owner") {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = SettingsSchema.safeParse(await req.json());
  if (!body.success) {
    return Response.json({ error: "Invalid settings payload" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from("businesses")
    .update({
      name: body.data.name,
      assistant_name: body.data.assistant_name,
      timezone: body.data.timezone,
      min_notice_minutes: body.data.min_notice_minutes,
      max_advance_days: body.data.max_advance_days,
      google_calendar_id: body.data.google_calendar_id || null,
      notify_email: body.data.notify_email || null,
    })
    .eq("id", session.businessId);

  if (error) return Response.json({ error: "Failed to save" }, { status: 500 });
  return Response.json({ ok: true });
}
