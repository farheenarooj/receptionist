import { describe, expect, it } from "vitest";
import {
  generateCandidateSlots,
  filterSlotsByPreference,
} from "../../lib/calendar/availability";
import { computeIdempotencyKey } from "../../lib/calendar/booking";
import { chunkText } from "../../lib/embeddings";

const baseBusiness = {
  timezone: "America/Los_Angeles",
  hours: {
    mon: [["09:00", "17:00"]] as [string, string][],
    tue: [["09:00", "17:00"]] as [string, string][],
    wed: [["09:00", "17:00"]] as [string, string][],
    thu: [["09:00", "17:00"]] as [string, string][],
    fri: [["09:00", "16:00"]] as [string, string][],
    sat: [] as [string, string][],
    sun: [] as [string, string][],
  },
  holidays: ["2026-12-25"],
  min_notice_minutes: 120,
  max_advance_days: 60,
};

const baseService = {
  duration_minutes: 60,
  buffer_minutes: 15,
};

describe("generateCandidateSlots", () => {
  it("generates slots within open hours and respects min_notice_minutes", () => {
    const now = new Date("2026-12-14T17:00:00Z"); // 09:00 PST on Mon
    const slots = generateCandidateSlots({
      business: baseBusiness,
      service: baseService,
      dateFrom: "2026-12-14",
      dateTo: "2026-12-14",
      now,
    });

    expect(slots.length).toBeGreaterThan(0);
    // Earliest slot must be >= 11:00 PST (09:00 + 120 min)
    expect(slots[0].start).toContain("2026-12-14T11:00:00");
  });

  it("skips holidays and closed days", () => {
    const now = new Date("2026-12-20T12:00:00Z");
    const holidaySlots = generateCandidateSlots({
      business: baseBusiness,
      service: baseService,
      dateFrom: "2026-12-25",
      dateTo: "2026-12-26", // Fri holiday + Sat closed
      now,
    });
    expect(holidaySlots).toHaveLength(0);
  });

  it("filters by time preference", () => {
    const now = new Date("2026-12-13T12:00:00Z");
    const allSlots = generateCandidateSlots({
      business: baseBusiness,
      service: baseService,
      dateFrom: "2026-12-14",
      dateTo: "2026-12-14",
      now,
    });
    const morning = filterSlotsByPreference(
      allSlots,
      baseBusiness.timezone,
      "morning",
    );
    const afternoon = filterSlotsByPreference(
      allSlots,
      baseBusiness.timezone,
      "afternoon",
    );
    expect(morning.length).toBeGreaterThan(0);
    expect(afternoon.length).toBeGreaterThan(0);
    expect(morning.every((s) => s.start.includes("T09:") || s.start.includes("T10:") || s.start.includes("T11:"))).toBe(true);
  });
});

describe("computeIdempotencyKey", () => {
  it("produces deterministic SHA-256 keys regardless of contact case/whitespace", () => {
    const k1 = computeIdempotencyKey({
      conversationId: "conv-1",
      serviceId: "svc-1",
      startIso: "2026-12-14T14:00:00-08:00",
      contact: " Sara@Example.com ",
    });
    const k2 = computeIdempotencyKey({
      conversationId: "conv-1",
      serviceId: "svc-1",
      startIso: "2026-12-14T14:00:00-08:00",
      contact: "sara@example.com",
    });
    expect(k1).toBe(k2);
    expect(k1).toHaveLength(64);
  });
});

describe("chunkText", () => {
  it("splits long documents into overlapping chunks", () => {
    const text = "Hello world. ".repeat(200);
    const chunks = chunkText(text, 500, 50);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.length <= 500)).toBe(true);
  });
});
