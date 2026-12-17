import { z } from "zod";
import { getStaffSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  calendarClient,
  isCalendarConfigured,
  withCalendarRetry,
} from "@/lib/calendar/client";

const PatchBookingSchema = z.object({
  status: z.enum(["confirmed", "cancelled", "completed", "no_show"]).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getStaffSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const body = PatchBookingSchema.safeParse(await req.json());
  if (!body.success) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: booking } = await admin
    .from("bookings")
    .select("*, businesses(google_calendar_id)")
    .eq("id", id)
    .eq("business_id", session.businessId)
    .maybeSingle();

  if (!booking) return Response.json({ error: "Not found" }, { status: 404 });

  if (body.data.status === "cancelled" && booking.google_event_id && isCalendarConfigured()) {
    const calendarId =
      (booking.businesses as unknown as { google_calendar_id: string | null })
        ?.google_calendar_id ?? process.env.GOOGLE_CALENDAR_ID;
    if (calendarId) {
      try {
        const cal = calendarClient();
        await withCalendarRetry(
          () =>
            cal.events.delete({
              calendarId,
              eventId: booking.google_event_id,
            }),
          booking.id,
        );
      } catch (err) {
        console.error("[api:bookings:patch:calendar]", err);
      }
    }
  }

  const { error } = await admin
    .from("bookings")
    .update(body.data)
    .eq("id", id)
    .eq("business_id", session.businessId);

  if (error) return Response.json({ error: "Failed to update booking" }, { status: 500 });
  return Response.json({ ok: true });
}
