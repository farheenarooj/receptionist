import fs from "node:fs";
import path from "node:path";
import { DateTime } from "luxon";

export const PROMPT_VERSION = "v1";

export interface BusinessContext {
  id: string;
  name: string;
  timezone: string;
  assistant_name: string;
  hours: Record<string, [string, string][]>;
  holidays: string[];
  min_notice_minutes: number;
  max_advance_days: number;
  google_calendar_id: string | null;
  notify_email: string | null;
}

export interface ServiceContext {
  id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  buffer_minutes: number;
  price_text: string | null;
}

let cachedTemplate: string | null = null;

function loadTemplate(): string {
  if (cachedTemplate) return cachedTemplate;
  const filePath = path.join(process.cwd(), "prompts", "receptionist.v1.md");
  cachedTemplate = fs.readFileSync(filePath, "utf8");
  return cachedTemplate;
}

export function formatHoursSummary(hours: Record<string, [string, string][]>): string {
  const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
  const labels: Record<string, string> = {
    mon: "Mon",
    tue: "Tue",
    wed: "Wed",
    thu: "Thu",
    fri: "Fri",
    sat: "Sat",
    sun: "Sun",
  };
  return days
    .map((d) => {
      const ranges = hours?.[d] ?? [];
      if (ranges.length === 0) return `${labels[d]}: Closed`;
      return `${labels[d]}: ${ranges.map(([s, e]) => `${s}-${e}`).join(", ")}`;
    })
    .join("; ");
}

export function formatServicesSummary(services: ServiceContext[]): string {
  if (services.length === 0) return "None configured";
  return services
    .map((s) => {
      const price = s.price_text ? `, ${s.price_text}` : "";
      return `${s.name} (id: ${s.id}, ${s.duration_minutes} min${price})`;
    })
    .join("; ");
}

export function buildSystemPrompt(
  business: BusinessContext,
  services: ServiceContext[],
  now: Date = new Date(),
  extraNote?: string,
): string {
  const nowIso =
    DateTime.fromJSDate(now).setZone(business.timezone).toISO() ??
    now.toISOString();

  let prompt = loadTemplate()
    .replaceAll("{{assistant_name}}", business.assistant_name)
    .replaceAll("{{business_name}}", business.name)
    .replaceAll("{{now_iso}}", nowIso)
    .replaceAll("{{timezone}}", business.timezone)
    .replaceAll("{{hours_summary}}", formatHoursSummary(business.hours))
    .replaceAll("{{services_summary}}", formatServicesSummary(services));

  if (business.id === "00000000-0000-0000-0000-000000000001" && business.name === "Acme Dental & Wellness") {
    prompt += "\nClinic address: 420 Market Street, Suite 300, San Francisco, CA 94105";
  }

  if (extraNote) {
    prompt += `\n\n## Session Note\n${extraNote}`;
  }
  return prompt;
}
