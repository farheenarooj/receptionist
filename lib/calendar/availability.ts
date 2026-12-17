import { DateTime, Interval } from "luxon";
import {
  calendarClient,
  isCalendarConfigured,
  withCalendarRetry,
} from "@/lib/calendar/client";
import { createAdminClient } from "@/lib/supabase/admin";
import type { BusinessContext, ServiceContext } from "@/lib/agent/prompt";

export type TimePreference = "morning" | "afternoon" | "evening" | "any";

export interface Slot {
  start: string;
  end: string;
}

const DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

interface BusyCacheEntry {
  expiresAt: number;
  busy: { start: string; end: string }[];
}
const freebusyCache = new Map<string, BusyCacheEntry>();

async function getGoogleBusyIntervals(
  calendarId: string | null,
  timeMin: string,
  timeMax: string,
  timeZone: string,
): Promise<{ start: string; end: string }[]> {
  if (!calendarId || !isCalendarConfigured()) {
    return [];
  }

  const cacheKey = `${calendarId}:${timeMin}:${timeMax}`;
  const cached = freebusyCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.busy;
  }

  const cal = calendarClient();
  const { data } = await withCalendarRetry(() =>
    cal.freebusy.query({
      requestBody: {
        timeMin,
        timeMax,
        timeZone,
        items: [{ id: calendarId }],
      },
    }),
  );

  const rawBusy = data.calendars?.[calendarId]?.busy ?? [];
  const busy = rawBusy
    .filter((b): b is { start: string; end: string } =>
      Boolean(b.start && b.end),
    )
    .map((b) => ({ start: b.start, end: b.end }));

  freebusyCache.set(cacheKey, {
    expiresAt: Date.now() + 30_000,
    busy,
  });

  return busy;
}

export function generateCandidateSlots(params: {
  business: Pick<
    BusinessContext,
    "timezone" | "hours" | "holidays" | "min_notice_minutes" | "max_advance_days"
  >;
  service: Pick<ServiceContext, "duration_minutes" | "buffer_minutes">;
  dateFrom: string;
  dateTo: string;
  now?: Date;
  stepMinutes?: number;
}): Slot[] {
  const {
    business,
    service,
    dateFrom,
    dateTo,
    now = new Date(),
    stepMinutes = 30,
  } = params;

  const tz = business.timezone || "UTC";
  const nowDt = DateTime.fromJSDate(now).setZone(tz);
  const minStart = nowDt.plus({ minutes: business.min_notice_minutes });
  const maxStart = nowDt.plus({ days: business.max_advance_days });
  const holidaySet = new Set(business.holidays ?? []);

  let cursor = DateTime.fromISO(dateFrom, { zone: tz }).startOf("day");
  const endDay = DateTime.fromISO(dateTo, { zone: tz }).startOf("day");
  const slots: Slot[] = [];

  while (cursor <= endDay) {
    const isoDate = cursor.toISODate();
    if (isoDate && !holidaySet.has(isoDate)) {
      const dayKey = DAY_KEYS[cursor.weekday - 1];
      const windows = business.hours?.[dayKey] ?? [];

      for (const [openStr, closeStr] of windows) {
        const [oh, om] = openStr.split(":").map(Number);
        const [ch, cm] = closeStr.split(":").map(Number);

        const windowStart = cursor.set({ hour: oh, minute: om, second: 0, millisecond: 0 });
        const windowEnd = cursor.set({ hour: ch, minute: cm, second: 0, millisecond: 0 });

        let slotStart = windowStart;
        while (slotStart.plus({ minutes: service.duration_minutes }) <= windowEnd) {
          const slotEnd = slotStart.plus({ minutes: service.duration_minutes });
          if (slotStart >= minStart && slotStart <= maxStart) {
            slots.push({
              start: slotStart.toISO()!,
              end: slotEnd.toISO()!,
            });
          }
          slotStart = slotStart.plus({ minutes: stepMinutes });
        }
      }
    }
    cursor = cursor.plus({ days: 1 });
  }

  return slots;
}

export function filterSlotsByPreference(
  slots: Slot[],
  timezone: string,
  preference: TimePreference,
): Slot[] {
  if (preference === "any") return slots;
  return slots.filter((slot) => {
    const hour = DateTime.fromISO(slot.start, { zone: timezone }).hour;
    if (preference === "morning") return hour < 12;
    if (preference === "afternoon") return hour >= 12 && hour < 17;
    if (preference === "evening") return hour >= 17;
    return true;
  });
}

export async function getAvailableSlots(params: {
  business: BusinessContext;
  service: ServiceContext;
  dateFrom: string;
  dateTo: string;
  timePreference?: TimePreference;
  limit?: number;
  now?: Date;
}): Promise<Slot[]> {
  const {
    business,
    service,
    dateFrom,
    dateTo,
    timePreference = "any",
    limit = 6,
    now = new Date(),
  } = params;

  const candidates = generateCandidateSlots({
    business,
    service,
    dateFrom,
    dateTo,
    now,
  });

  if (candidates.length === 0) return [];

  const tz = business.timezone || "UTC";
  const rangeMin = DateTime.fromISO(dateFrom, { zone: tz }).startOf("day").toISO()!;
  const rangeMax = DateTime.fromISO(dateTo, { zone: tz }).endOf("day").toISO()!;

  const admin = createAdminClient();
  const [{ data: dbBookings }, googleBusy] = await Promise.all([
    admin
      .from("bookings")
      .select("start_at, end_at")
      .eq("business_id", business.id)
      .eq("status", "confirmed")
      .lt("start_at", rangeMax)
      .gt("end_at", rangeMin),
    getGoogleBusyIntervals(
      business.google_calendar_id ?? process.env.GOOGLE_CALENDAR_ID ?? null,
      rangeMin,
      rangeMax,
      tz,
    ),
  ]);

  const busyIntervals: Interval[] = [
    ...(dbBookings ?? []).map((b) =>
      Interval.fromDateTimes(
        DateTime.fromISO(b.start_at),
        DateTime.fromISO(b.end_at),
      ),
    ),
    ...googleBusy.map((b) =>
      Interval.fromDateTimes(
        DateTime.fromISO(b.start),
        DateTime.fromISO(b.end),
      ),
    ),
  ].filter((iv) => iv.isValid);

  const buffer = service.buffer_minutes ?? 0;
  const openSlots = candidates.filter((slot) => {
    const bufferedStart = DateTime.fromISO(slot.start).minus({ minutes: buffer });
    const bufferedEnd = DateTime.fromISO(slot.end).plus({ minutes: buffer });
    const slotInterval = Interval.fromDateTimes(bufferedStart, bufferedEnd);
    return !busyIntervals.some((busy) => busy.overlaps(slotInterval));
  });

  const preferred = filterSlotsByPreference(openSlots, tz, timePreference);
  return preferred.slice(0, limit);
}
