import Link from "next/link";
import { ArrowRight, Clock, MapPin, Phone, Sparkles } from "lucide-react";
import { getDefaultBusinessAndServices } from "@/lib/business";
import { formatHoursSummary } from "@/lib/agent/prompt";
import { ChatPanel } from "@/components/chat/chat-panel";
import { ChatErrorBoundary } from "@/components/chat/chat-error-boundary";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

export const instant = false;

export default async function HomePage() {
  let business;
  let services: Awaited<ReturnType<typeof getDefaultBusinessAndServices>>["services"] = [];

  try {
    const data = await getDefaultBusinessAndServices();
    business = data.business;
    services = data.services;
  } catch {
    business = {
      id: "default",
      name: "Acme Dental & Wellness",
      timezone: "America/Los_Angeles",
      assistant_name: "Maya",
      hours: {
        mon: [["09:00", "17:00"]] as [string, string][],
        tue: [["09:00", "17:00"]] as [string, string][],
        wed: [["09:00", "17:00"]] as [string, string][],
        thu: [["09:00", "17:00"]] as [string, string][],
        fri: [["09:00", "16:00"]] as [string, string][],
        sat: [] as [string, string][],
        sun: [] as [string, string][],
      },
      holidays: [],
      min_notice_minutes: 120,
      max_advance_days: 60,
      google_calendar_id: null,
      notify_email: "owner@example.com",
    };
  }

  const hoursText = formatHoursSummary(business.hours);

  return (
    <div className="min-h-dvh lg:flex">
      <main className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-5xl px-5 py-6 sm:px-8 lg:px-12 lg:py-10">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 pb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              {business.name}
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              420 Market Street, Suite 300, San Francisco
            </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="text-sm font-semibold text-muted-foreground transition-colors hover:text-primary"
            >
              Staff login
            </Link>
            <Button asChild>
              <a href="#services">Explore care <ArrowRight className="h-4 w-4" /></a>
            </Button>
          </div>
        </header>

        <Separator />

        {/* Intro */}
        <section className="my-8 rounded-[2rem] bg-gradient-to-br from-primary to-sky-400 px-7 py-10 text-primary-foreground shadow-xl shadow-primary/20 sm:px-10">
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-primary-foreground/75">Care, made simple</p>
          <h2 className="max-w-xl text-3xl font-extrabold leading-tight sm:text-5xl">
            Feel good about your next visit.
          </h2>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-primary-foreground/85">
            Ask Maya anything, find a time, or book your appointment in a few simple messages.
          </p>
        </section>

        <Separator />

        {/* Services */}
        <section id="services" className="py-8">
          <h2 className="text-2xl font-extrabold">Services</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {services.length === 0 ? (
              <p className="p-4 text-sm text-muted-foreground">
                No services configured yet.
              </p>
            ) : (
              services.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-col gap-3 rounded-3xl border bg-card/80 p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:justify-between"
                >
                  <div>
                    <p className="font-extrabold">{s.name}</p>
                    {s.description && (
                      <p className="text-sm text-muted-foreground">
                        {s.description}
                      </p>
                    )}
                  </div>
                  <div className="text-sm text-muted-foreground sm:text-right">
                    <span>{s.duration_minutes} min</span>
                    {s.price_text && <span> &middot; {s.price_text}</span>}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <Separator />

        {/* Hours & Location */}
        <section className="grid gap-6 py-8 md:grid-cols-2">
          <div className="rounded-3xl border bg-card/70 p-5">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Clock className="h-4 w-4 text-muted-foreground" />
              Opening hours
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {hoursText}
            </p>
          </div>
          <div className="rounded-3xl border bg-card/70 p-5">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <MapPin className="h-4 w-4 text-muted-foreground" />
              Location &amp; contact
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              420 Market Street, Suite 300, San Francisco, CA 94105
            </p>
            {business.notify_email && (
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                <Phone className="h-3.5 w-3.5" />
                {business.notify_email}
              </p>
            )}
          </div>
        </section>
        </div>
      </main>

      <ChatErrorBoundary
        businessName={business.name}
        notifyEmail={business.notify_email}
      >
        <ChatPanel
          businessName={business.name}
          assistantName={business.assistant_name}
          timezone={business.timezone}
        />
      </ChatErrorBoundary>
    </div>
  );
}
