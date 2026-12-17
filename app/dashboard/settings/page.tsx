import { redirect } from "next/navigation";
import { getStaffSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  SettingsClient,
  type BusinessSettings,
} from "@/components/dashboard/settings-client";

export default async function SettingsPage() {
  const session = await getStaffSession();
  if (!session || session.role !== "owner") {
    redirect("/dashboard");
  }

  const admin = createAdminClient();
  const { data: business } = await admin
    .from("businesses")
    .select(
      "name, assistant_name, timezone, min_notice_minutes, max_advance_days, google_calendar_id, notify_email",
    )
    .eq("id", session.businessId)
    .single();

  if (!business) redirect("/dashboard");

  return <SettingsClient initial={business as BusinessSettings} />;
}
