import { redirect } from "next/navigation";
import { getStaffSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  ServicesClient,
  type ServiceRow,
} from "@/components/dashboard/services-client";

export default async function ServicesPage() {
  const session = await getStaffSession();
  if (!session || session.role !== "owner") {
    redirect("/dashboard");
  }

  const admin = createAdminClient();
  const { data: services } = await admin
    .from("services")
    .select("*")
    .eq("business_id", session.businessId)
    .order("name", { ascending: true });

  return <ServicesClient services={(services ?? []) as ServiceRow[]} />;
}
