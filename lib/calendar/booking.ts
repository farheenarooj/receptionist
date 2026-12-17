import crypto from "node:crypto";
import { DateTime } from "luxon";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  calendarClient,
  isCalendarConfigured,
  withCalendarRetry,
} from "@/lib/calendar/client";
import { getAvailableSlots } from "@/lib/calendar/availability";
import { sendEmail } from "@/lib/email";
import type { BusinessContext, ServiceContext } from "@/lib/agent/prompt";

export function computeIdempotencyKey(params: {
  conversationId: string;
  serviceId: string;
  startIso: string;
  contact: string;
}): string {
  const raw = `${params.conversationId}:${params.serviceId}:${params.startIso}:${params.contact.trim().toLowerCase()}`;
  return crypto.createHash("sha256").update(raw).digest("hex");
}

export function generateReferenceCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(8);
  let code = "";
  for (let i = 0; i < 8; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

export async function createBooking(params: {
  business: BusinessContext;
  service: ServiceContext;
  conversationId: string;
  startIso: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  notes?: string;
}) {
  const {
    business,
    service,
    conversationId,
    startIso,
    customerName,
    customerEmail,
    customerPhone,
    notes,
  } = params;

  const contact = (customerEmail ?? customerPhone ?? "").trim();
  const idempotencyKey = computeIdempotencyKey({
    conversationId,
    serviceId: service.id,
    startIso,
    contact,
  });

  const admin = createAdminClient();

  // Check idempotency
  const { data: existing } = await admin
    .from("bookings")
    .select("id, reference_code, start_at, end_at, status")
    .eq("idempotency_key", idempotencyKey)
    .maybeSingle();

  if (existing) {
    return {
      ok: true as const,
      duplicate: true,
      data: {
        booking_id: existing.id,
        reference_code: existing.reference_code,
        start: existing.start_at,
        end: existing.end_at,
        service_name: service.name,
      },
    };
  }

  const tz = business.timezone || "UTC";
  const startDt = DateTime.fromISO(startIso, { zone: tz });
  if (!startDt.isValid) {
    return {
      ok: false as const,
      error: { code: "INVALID_DATE", message: "Invalid start timestamp." },
    };
  }

  const nowDt = DateTime.now().setZone(tz);
  if (startDt < nowDt.plus({ minutes: business.min_notice_minutes })) {
    return {
      ok: false as const,
      error: {
        code: "TOO_SOON",
        message: `Bookings require at least ${business.min_notice_minutes} minutes notice.`,
      },
    };
  }
  if (startDt > nowDt.plus({ days: business.max_advance_days })) {
    return {
      ok: false as const,
      error: {
        code: "TOO_FAR",
        message: `Bookings can only be made up to ${business.max_advance_days} days in advance.`,
      },
    };
  }

  const endDt = startDt.plus({ minutes: service.duration_minutes });
  const dateStr = startDt.toISODate()!;

  // Re-check availability for the exact slot
  const available = await getAvailableSlots({
    business,
    service,
    dateFrom: dateStr,
    dateTo: dateStr,
    limit: 50,
  });

  const isAvailable = available.some(
    (s) => DateTime.fromISO(s.start).toMillis() === startDt.toMillis(),
  );
  if (!isAvailable) {
    return {
      ok: false as const,
      error: {
        code: "SLOT_TAKEN",
        message: "That time slot is no longer available.",
      },
    };
  }

  const referenceCode = generateReferenceCode();

  const { data: inserted, error: insertError } = await admin
    .from("bookings")
    .insert({
      business_id: business.id,
      conversation_id: conversationId,
      service_id: service.id,
      reference_code: referenceCode,
      customer_name: customerName,
      customer_email: customerEmail ?? null,
      customer_phone: customerPhone ?? null,
      notes: notes ?? null,
      start_at: startDt.toISO()!,
      end_at: endDt.toISO()!,
      status: "confirmed",
      idempotency_key: idempotencyKey,
    })
    .select("id, reference_code, start_at, end_at")
    .single();

  if (insertError || !inserted) {
    if (insertError?.code === "23P01") {
      return {
        ok: false as const,
        error: {
          code: "SLOT_TAKEN",
          message: "That time slot was just booked by someone else.",
        },
      };
    }
    throw insertError ?? new Error("Failed to insert booking");
  }

  const calendarId =
    business.google_calendar_id ?? process.env.GOOGLE_CALENDAR_ID ?? null;
  let googleEventId: string | null = null;

  if (calendarId && isCalendarConfigured()) {
    const eventId = inserted.id.replace(/-/g, "").toLowerCase();
    try {
      const cal = calendarClient();
      await withCalendarRetry(
        () =>
          cal.events.insert({
            calendarId,
            requestBody: {
              id: eventId,
              summary: `${service.name}: ${customerName}`,
              description: [
                `Ref: ${inserted.reference_code}`,
                `Contact: ${contact}`,
                notes ? `Notes: ${notes}` : "",
                "Booked via AI receptionist",
              ]
                .filter(Boolean)
                .join("\n"),
              start: { dateTime: startDt.toISO()!, timeZone: tz },
              end: { dateTime: endDt.toISO()!, timeZone: tz },
              extendedProperties: { private: { booking_id: inserted.id } },
            },
          }),
        inserted.id,
      );
      googleEventId = eventId;
    } catch (err: unknown) {
      const status = (err as { code?: number; status?: number })?.code ??
        (err as { status?: number })?.status;
      if (status === 409) {
        googleEventId = eventId;
      } else {
        // Roll back DB booking if calendar insertion fails
        await admin.from("bookings").delete().eq("id", inserted.id);
        return {
          ok: false as const,
          error: {
            code: "CALENDAR_UNAVAILABLE",
            message: "Unable to reach the calendar right now.",
          },
        };
      }
    }

    await admin
      .from("bookings")
      .update({ google_event_id: googleEventId })
      .eq("id", inserted.id);
  }

  const formattedWhen = startDt.toFormat("ccc d LLL, h:mm a");
  if (customerEmail) {
    await sendEmail({
      to: customerEmail,
      subject: `Booking confirmed: ${service.name} (${formattedWhen})`,
      text: `Hi ${customerName},\n\nYour ${service.name} appointment with ${business.name} is confirmed for ${formattedWhen} (${tz}).\nReference code: ${inserted.reference_code}\n\nTo reschedule or cancel, chat with us anytime with your reference code.`,
    });
  }
  if (business.notify_email) {
    await sendEmail({
      to: business.notify_email,
      subject: `New booking: ${service.name} - ${customerName}`,
      text: `Service: ${service.name}\nWhen: ${formattedWhen} (${tz})\nCustomer: ${customerName} (${contact})\nRef: ${inserted.reference_code}`,
    });
  }

  return {
    ok: true as const,
    duplicate: false,
    data: {
      booking_id: inserted.id,
      reference_code: inserted.reference_code,
      start: inserted.start_at,
      end: inserted.end_at,
      service_name: service.name,
    },
  };
}
