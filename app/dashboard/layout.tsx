import { redirect } from "next/navigation";
import { getStaffSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getStaffSession();
  if (!session) {
    redirect("/login");
  }

  const admin = createAdminClient();
  const [{ data: business }, { count: openEsc }, { count: newLeads }] =
    await Promise.all([
      admin
        .from("businesses")
        .select("name")
        .eq("id", session.businessId)
        .single(),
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
    ]);

  return (
    <DashboardShell
      businessName={business?.name ?? "Dashboard"}
      userEmail={session.email}
      role={session.role}
      initialOpenEscalations={openEsc ?? 0}
      initialNewLeads={newLeads ?? 0}
    >
      {children}
    </DashboardShell>
  );
}
