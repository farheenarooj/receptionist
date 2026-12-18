import Link from "next/link";
import { ArrowDownRight, ArrowRight, Mail } from "lucide-react";
import { getDefaultBusinessAndServices } from "@/lib/business";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { StackGallery } from "@/components/landing/stack-gallery";

export default async function HomePage() {
  let business;

  try {
    const data = await getDefaultBusinessAndServices();
    business = data.business;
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

  return (
    <div className="min-h-dvh">
      <main className="min-w-0">
        <div className="mx-auto w-full max-w-7xl px-5 py-6 sm:px-8 lg:px-12 lg:py-8">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 pb-6">
          <div>
            <p className="xyz-wordmark">XYZ</p>
            <p className="mt-1 text-xs uppercase tracking-[0.18em] text-muted-foreground">Interior design studio</p>
          </div>
          <Button asChild>
            <Link href="/chat">Talk Over AI <ArrowRight className="h-4 w-4" /></Link>
          </Button>
        </header>

        <Separator />

        {/* Intro */}
        <section className="xyz-hero my-8 overflow-hidden rounded-[2rem] text-white shadow-2xl">
          <img className="xyz-hero-image" src="https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1800&q=85" alt="Warm, refined living room interior" />
          <div className="xyz-hero-overlay" />
          <div className="relative z-10 max-w-2xl px-7 py-16 sm:px-12 sm:py-24">
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.24em] text-white/75">Spaces with a point of view</p>
            <h2 className="xyz-hero-title max-w-xl font-serif text-4xl leading-[0.98] sm:text-6xl">Rooms that feel like they were always meant to be there.</h2>
            <p className="mt-6 max-w-lg text-sm leading-6 text-white/80 sm:text-base">XYZ creates warm, expressive interiors shaped around how you live.</p>
          </div>
        </section>

        <Separator />

        {/* Services */}
        <section id="projects" className="py-12 sm:py-20">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9B3E4F]">Selected work</p>
          <h2 className="mt-2 font-serif text-3xl text-[#552C35]">A quieter kind of luxury.</h2>
          <StackGallery />
        </section>

        <section id="services" className="border-t border-[#dfc9c1] py-14 sm:py-20">
          <div className="grid gap-10 lg:grid-cols-[.8fr_1.2fr]">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9B3E4F]">What we do</p>
              <h2 className="mt-3 max-w-sm font-serif text-4xl leading-tight text-[#552C35]">A considered process from first sketch to final detail.</h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {["Full-service interiors", "Residential spaces", "Hospitality concepts", "Styling and sourcing"].map((item, index) => (
                <div key={item} className="group flex items-center justify-between border-b border-[#dfc9c1] py-4 text-[#552C35]">
                  <span className="text-sm font-semibold">0{index + 1} / {item}</span>
                  <ArrowDownRight className="h-4 w-4 transition-transform group-hover:translate-x-1 group-hover:translate-y-1" />
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="xyz-statement rounded-[2rem] px-7 py-14 text-[#F7EEE9] sm:px-12 sm:py-20">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#E7C4C0]">Our point of view</p>
          <p className="mt-6 max-w-4xl font-serif text-3xl leading-tight sm:text-5xl">The best rooms do not ask for attention. They make you want to stay.</p>
        </section>

        <section id="contact" className="grid gap-8 border-t border-[#dfc9c1] py-14 sm:py-20 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9B3E4F]">Begin a conversation</p>
            <h2 className="mt-3 max-w-2xl font-serif text-4xl leading-tight text-[#552C35] sm:text-6xl">Tell us about the space you are imagining.</h2>
          </div>
          <a href="mailto:studio@xyzinterior.com" className="inline-flex items-center gap-3 text-sm font-bold text-[#552C35] underline decoration-[#B98783] underline-offset-8"><Mail className="h-4 w-4" /> studio@xyzinterior.com</a>
        </section>

        <footer className="flex flex-col gap-3 border-t border-[#dfc9c1] py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p className="xyz-wordmark text-base">XYZ</p>
          <p>Interior design studio · San Francisco · New York</p>
          <p>© 2026 XYZ</p>
        </footer>
        </div>
      </main>

      <a href="https://wa.me/?text=Hello%20XYZ%20Studio%2C%20I%27d%20like%20to%20discuss%20an%20interior%20design%20project." target="_blank" rel="noreferrer" aria-label="Contact XYZ on WhatsApp" className="xyz-whatsapp"><img src="https://cdn.simpleicons.org/whatsapp/F7EEE9" alt="" aria-hidden="true" /></a>
    </div>
  );
}
