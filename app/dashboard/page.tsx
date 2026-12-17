import Link from "next/link";
import { DateTime } from "luxon";
import { getStaffSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function DashboardOverviewPage() {
  const session = await getStaffSession();
  if (!session) return null;

  const admin = createAdminClient();
  const { data: business } = await admin
    .from("businesses")
    .select("timezone")
    .eq("id", session.businessId)
    .single();
  const tz = business?.timezone ?? "UTC";

  const now = DateTime.now().setZone(tz);
  const startOfToday = now.startOf("day").toISO()!;
  const endOfToday = now.endOf("day").toISO()!;
  const sevenDaysAgo = now.minus({ days: 7 }).toISO()!;

  const [
    { count: todayBookings },
    { count: openEscalations },
    { count: newLeads },
    { count: weekBookings },
    { data: upcomingBookings },
  ] = await Promise.all([
    admin
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("business_id", session.businessId)
      .eq("status", "confirmed")
      .gte("start_at", startOfToday)
      .lte("start_at", endOfToday),
    admin
      .from("escalations")
      .select("id", { count: "exact", head: true })
      .eq("business_id", session.businessId)
      .eq("status", "open"),
    admin
      .from("leads")
      .select("id", { count: "exact", head: true })
      .eq("business_id", session.businessId)
      .eq("status", "new"),
    admin
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("business_id", session.businessId)
      .gte("created_at", sevenDaysAgo),
    admin
      .from("bookings")
      .select("id, reference_code, customer_name, start_at, status, services(name)")
      .eq("business_id", session.businessId)
      .eq("status", "confirmed")
      .gte("start_at", now.toISO()!)
      .order("start_at", { ascending: true })
      .limit(5),
  ]);

  return (
    <div className="space-y-4 lg:h-[calc(100dvh-4.5rem)] lg:overflow-hidden">
      <div>
        <p className="text-xs font-bold text-primary">Good morning</p>
        <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight">Your dashboard</h1>
        <p className="mt-0.5 text-xs text-muted-foreground">A quick look at what needs your attention.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="rounded-2xl border-0 bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/20">
          <CardHeader className="px-4 pb-1 pt-4">
            <CardTitle className="text-xs font-bold text-white/80">
              Today&apos;s bookings
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-3xl font-extrabold">{todayBookings ?? 0}</p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-0 bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-lg shadow-pink-500/15">
          <CardHeader className="px-4 pb-1 pt-4">
            <CardTitle className="text-xs font-bold text-white/80">
              Open escalations
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-3xl font-extrabold">{openEscalations ?? 0}</p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-0 bg-gradient-to-br from-sky-400 to-blue-500 text-white shadow-lg shadow-sky-500/15">
          <CardHeader className="px-4 pb-1 pt-4">
            <CardTitle className="text-xs font-bold text-white/80">
              New messages
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-3xl font-extrabold">{newLeads ?? 0}</p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-0 bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-orange-500/15">
          <CardHeader className="px-4 pb-1 pt-4">
            <CardTitle className="text-xs font-bold text-white/80">
              Last 7 days bookings
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-3xl font-extrabold">{weekBookings ?? 0}</p>
          </CardContent>
        </Card>
      </div>

      <div className="flex min-h-0 flex-1 flex-col space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold">Upcoming bookings</h2>
          <Link
            href="/dashboard/bookings"
            className="text-xs font-bold text-primary hover:text-primary/80"
          >
            View all
          </Link>
        </div>

        <div className="min-h-0 flex-1 overflow-auto rounded-2xl border-0 bg-white shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
              <TableHead className="h-9 text-[11px]">Customer</TableHead>
              <TableHead className="h-9 text-[11px]">Service</TableHead>
              <TableHead className="h-9 text-[11px]">When</TableHead>
              <TableHead className="h-9 text-[11px]">Ref</TableHead>
              <TableHead className="h-9 text-[11px]">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!upcomingBookings?.length ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground">
                    No upcoming bookings yet.
                  </TableCell>
                </TableRow>
              ) : (
                upcomingBookings.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="py-2 text-xs font-bold">{b.customer_name}</TableCell>
                    <TableCell className="py-2 text-xs">
                      {(b.services as unknown as { name: string })?.name ?? "Service"}
                    </TableCell>
                    <TableCell className="py-2 text-xs">
                      {DateTime.fromISO(b.start_at, { zone: tz }).toFormat(
                        "ccc d LLL, h:mm a",
                      )}
                    </TableCell>
                    <TableCell className="py-2 font-mono text-[10px]">
                      {b.reference_code}
                    </TableCell>
                    <TableCell className="py-2">
                      <Badge variant="secondary">{b.status}</Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
