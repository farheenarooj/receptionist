import { google, type calendar_v3 } from "googleapis";

export function isCalendarConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_PRIVATE_KEY,
  );
}

export function calendarClient(): calendar_v3.Calendar {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const rawKey = process.env.GOOGLE_PRIVATE_KEY;
  if (!email || !rawKey) {
    throw new Error("Google Calendar service account is not configured");
  }

  const auth = new google.auth.JWT({
    email,
    key: rawKey.replace(/\\n/g, "\n"),
    scopes: ["https://www.googleapis.com/auth/calendar"],
  });

  return google.calendar({
    version: "v3",
    auth,
    timeout: 8000,
  });
}

export async function withCalendarRetry<T>(
  fn: () => Promise<T>,
  bookingId?: string,
): Promise<T> {
  try {
    return await fn();
  } catch (err: unknown) {
    const status = (err as { code?: number; status?: number })?.code ??
      (err as { status?: number })?.status;
    if (status === 429 || status === 403 || (status && status >= 500)) {
      console.warn("[calendar:retrying]", { bookingId, status });
      await new Promise((r) => setTimeout(r, 500));
      return await fn();
    }
    throw err;
  }
}
