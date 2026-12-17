import { tool } from "ai";
import { z } from "zod";
import { DateTime } from "luxon";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAvailableSlots } from "@/lib/calendar/availability";
import { createBooking } from "@/lib/calendar/booking";
import {
  calendarClient,
  isCalendarConfigured,
  withCalendarRetry,
} from "@/lib/calendar/client";
import type { BusinessContext, ServiceContext } from "@/lib/agent/prompt";

const CANCELLATION_NOTICE_HOURS = 24;

export function createBookingTools(params: {
  business: BusinessContext;
  services: ServiceContext[];
  conversationId: string;
}) {
  const { business, services, conversationId } = params;
  const serviceMap = new Map(services.map((s) => [s.id, s]));

  return {
    check_availability: tool({
      description:
        "Check real-time appointment availability for a service within a date range (max 14 days).",
      inputSchema: z.object({
        service_id: z.string().uuid(),
        date_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        date_to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        time_preference: z
          .enum(["morning", "afternoon", "evening", "any"])
          .default("any"),
      }),
      execute: async ({ service_id, date_from, date_to, time_preference }) => {
        const service = serviceMap.get(service_id);
        if (!service) {
          return {
            ok: false,
            error: {
              code: "SERVICE_NOT_FOUND",
              message: "Service not found.",
            },
          };
        }

        const start = DateTime.fromISO(date_from, { zone: business.timezone });
        const end = DateTime.fromISO(date_to, { zone: business.timezone });
        if (!start.isValid || !end.isValid || end < start || end.diff(start, "days").days > 14) {
          return {
            ok: false,
            error: {
              code: "INVALID_RANGE",
              message: "Date range must be valid and at most 14 days.",
            },
          };
        }

        try {
          const slots = await getAvailableSlots({
            business,
            service,
            dateFrom: date_from,
            dateTo: date_to,
            timePreference: time_preference,
            limit: 6,
          });
          return { ok: true, data: { slots } };
        } catch (err) {
          console.error("[tool:check_availability]", err);
          return {
            ok: false,
            error: {
              code: "CALENDAR_UNAVAILABLE",
              message: "Calendar availability is temporarily unavailable.",
            },
          };
        }
      },
    }),

    book_appointment: tool({
      description:
        "Book an appointment after the visitor has explicitly confirmed service, date, time, name, and contact.",
      inputSchema: z
        .object({
          service_id: z.string().uuid(),
          start: z.string().datetime({ offset: true }),
          customer_name: z.string().min(2).max(100),
          customer_email: z.string().email().optional(),
          customer_phone: z
            .string()
            .regex(/^\+?[0-9 ()-]{7,20}$/)
            .optional(),
          notes: z.string().max(300).optional(),
          user_confirmed: z.literal(true),
        })
        .refine((v) => v.customer_email || v.customer_phone, {
          message: "Either customer_email or customer_phone is required.",
        }),
      execute: async ({
        service_id,
        start,
        customer_name,
        customer_email,
        customer_phone,
        notes,
      }) => {
        const service = serviceMap.get(service_id);
        if (!service) {
          return {
            ok: false,
            error: {
              code: "SERVICE_NOT_FOUND",
              message: "Service not found.",
            },
          };
        }

        try {
          return await createBooking({
            business,
            service,
            conversationId,
            startIso: start,
            customerName: customer_name,
            customerEmail: customer_email,
            customerPhone: customer_phone,
            notes,
          });
        } catch (err) {
          console.error("[tool:book_appointment]", err);
          return {
            ok: false,
            error: {
              code: "INTERNAL",
              message: "Could not complete booking right now.",
            },
          };
        }
      },
    }),

    lookup_booking: tool({
      description:
        "Look up an existing booking using both the 8-character reference code and the customer's email or phone.",
      inputSchema: z.object({
        reference_code: z.string().length(8),
        contact: z.string().min(3).max(120),
      }),
      execute: async ({ reference_code, contact }) => {
        const admin = createAdminClient();
        const normalizedRef = reference_code.trim().toUpperCase();
        const normalizedContact = contact.trim().toLowerCase();

        const { data: booking } = await admin
          .from("bookings")
          .select("id, service_id, start_at, end_at, status, customer_email, customer_phone, services(name)")
          .eq("business_id", business.id)
          .eq("reference_code", normalizedRef)
          .maybeSingle();

        if (!booking) {
          return {
            ok: false,
            error: { code: "NOT_FOUND", message: "Booking not found." },
          };
        }

        const emailMatch =
          booking.customer_email?.trim().toLowerCase() === normalizedContact;
        const phoneMatch =
          booking.customer_phone?.replace(/\D/g, "") ===
            normalizedContact.replace(/\D/g, "") &&
          normalizedContact.replace(/\D/g, "").length >= 7;

        if (!emailMatch && !phoneMatch) {
          return {
            ok: false,
            error: { code: "NOT_FOUND", message: "Booking not found." },
          };
        }

        // Record verified booking ID on the conversation for reschedule/cancel authorization
        const { data: conv } = await admin
          .from("conversations")
          .select("verified_booking_ids")
          .eq("id", conversationId)
          .single();

        const existingIds: string[] = conv?.verified_booking_ids ?? [];
        if (!existingIds.includes(booking.id)) {
          await admin
            .from("conversations")
            .update({ verified_booking_ids: [...existingIds, booking.id] })
            .eq("id", conversationId);
        }

        return {
          ok: true,
          data: {
            booking_id: booking.id,
            service_name:
              (booking.services as unknown as { name: string })?.name ?? "Appointment",
            start: booking.start_at,
            end: booking.end_at,
            status: booking.status,
          },
        };
      },
    }),

    reschedule_booking: tool({
      description:
        "Reschedule a verified booking to a new start time after explicit user confirmation.",
      inputSchema: z.object({
        booking_id: z.string().uuid(),
        new_start: z.string().datetime({ offset: true }),
        user_confirmed: z.literal(true),
      }),
      execute: async ({ booking_id, new_start }) => {
        const admin = createAdminClient();
        const { data: conv } = await admin
          .from("conversations")
          .select("verified_booking_ids")
          .eq("id", conversationId)
          .single();

        if (!(conv?.verified_booking_ids ?? []).includes(booking_id)) {
          return {
            ok: false,
            error: {
              code: "NOT_FOUND",
              message: "Please verify the booking with lookup_booking first.",
            },
          };
        }

        const { data: booking } = await admin
          .from("bookings")
          .select("*")
          .eq("id", booking_id)
          .eq("business_id", business.id)
          .single();

        if (!booking || booking.status !== "confirmed") {
          return {
            ok: false,
            error: { code: "NOT_FOUND", message: "Confirmed booking not found." },
          };
        }

        const tz = business.timezone || "UTC";
        if (
          DateTime.fromISO(booking.start_at).diff(DateTime.now(), "hours").hours <
          CANCELLATION_NOTICE_HOURS
        ) {
          return {
            ok: false,
            error: {
              code: "POLICY_VIOLATION",
              message: `Changes require at least ${CANCELLATION_NOTICE_HOURS} hours notice.`,
            },
          };
        }

        const service = serviceMap.get(booking.service_id);
        if (!service) {
          return {
            ok: false,
            error: { code: "SERVICE_NOT_FOUND", message: "Service not found." },
          };
        }

        const newStartDt = DateTime.fromISO(new_start, { zone: tz });
        const newEndDt = newStartDt.plus({ minutes: service.duration_minutes });
        const dateStr = newStartDt.toISODate()!;
        const slots = await getAvailableSlots({
          business,
          service,
          dateFrom: dateStr,
          dateTo: dateStr,
          limit: 50,
        });
        const isFree = slots.some(
          (s) => DateTime.fromISO(s.start).toMillis() === newStartDt.toMillis(),
        );
        if (!isFree) {
          return {
            ok: false,
            error: { code: "SLOT_TAKEN", message: "The new slot is not available." },
          };
        }

        const calendarId =
          business.google_calendar_id ?? process.env.GOOGLE_CALENDAR_ID ?? null;
        if (calendarId && isCalendarConfigured() && booking.google_event_id) {
          try {
            const cal = calendarClient();
            await withCalendarRetry(
              () =>
                cal.events.patch({
                  calendarId,
                  eventId: booking.google_event_id,
                  requestBody: {
                    start: { dateTime: newStartDt.toISO()!, timeZone: tz },
                    end: { dateTime: newEndDt.toISO()!, timeZone: tz },
                  },
                }),
              booking.id,
            );
          } catch (err) {
            console.error("[tool:reschedule_booking:calendar]", err);
            return {
              ok: false,
              error: {
                code: "CALENDAR_UNAVAILABLE",
                message: "Unable to update the calendar right now.",
              },
            };
          }
        }

        const { error: updateError } = await admin
          .from("bookings")
          .update({
            start_at: newStartDt.toISO()!,
            end_at: newEndDt.toISO()!,
          })
          .eq("id", booking.id);

        if (updateError) {
          return {
            ok: false,
            error: { code: "SLOT_TAKEN", message: "Could not reschedule to that slot." },
          };
        }

        return {
          ok: true,
          data: {
            booking_id: booking.id,
            reference_code: booking.reference_code,
            start: newStartDt.toISO()!,
            end: newEndDt.toISO()!,
            service_name: service.name,
          },
        };
      },
    }),

    cancel_booking: tool({
      description:
        "Cancel a verified booking after explicit user confirmation.",
      inputSchema: z.object({
        booking_id: z.string().uuid(),
        user_confirmed: z.literal(true),
      }),
      execute: async ({ booking_id }) => {
        const admin = createAdminClient();
        const { data: conv } = await admin
          .from("conversations")
          .select("verified_booking_ids")
          .eq("id", conversationId)
          .single();

        if (!(conv?.verified_booking_ids ?? []).includes(booking_id)) {
          return {
            ok: false,
            error: {
              code: "NOT_FOUND",
              message: "Please verify the booking with lookup_booking first.",
            },
          };
        }

        const { data: booking } = await admin
          .from("bookings")
          .select("*")
          .eq("id", booking_id)
          .eq("business_id", business.id)
          .single();

        if (!booking || booking.status !== "confirmed") {
          return {
            ok: false,
            error: { code: "NOT_FOUND", message: "Confirmed booking not found." },
          };
        }

        if (
          DateTime.fromISO(booking.start_at).diff(DateTime.now(), "hours").hours <
          CANCELLATION_NOTICE_HOURS
        ) {
          return {
            ok: false,
            error: {
              code: "POLICY_VIOLATION",
              message: `Cancellations require at least ${CANCELLATION_NOTICE_HOURS} hours notice.`,
            },
          };
        }

        const calendarId =
          business.google_calendar_id ?? process.env.GOOGLE_CALENDAR_ID ?? null;
        if (calendarId && isCalendarConfigured() && booking.google_event_id) {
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
          } catch (err: unknown) {
            const status = (err as { code?: number; status?: number })?.code ??
              (err as { status?: number })?.status;
            if (status !== 404 && status !== 410) {
              return {
                ok: false,
                error: {
                  code: "CALENDAR_UNAVAILABLE",
                  message: "Unable to update the calendar right now.",
                },
              };
            }
          }
        }

        await admin
          .from("bookings")
          .update({ status: "cancelled" })
          .eq("id", booking.id);

        return {
          ok: true,
          data: {
            booking_id: booking.id,
            reference_code: booking.reference_code,
            status: "cancelled",
          },
        };
      },
    }),
  };
}
