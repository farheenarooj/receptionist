import { getStaffSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  MessagesClient,
  type LeadRow,
} from "@/components/dashboard/messages-client";

export default async function MessagesPage() {
  const session = await getStaffSession();
  if (!session) return null;

  const admin = createAdminClient();
  const [{ data: business }, { data: leads }] = await Promise.all([
    admin
      .from("businesses")
      .select("timezone")
      .eq("id", session.businessId)
      .single(),
    admin
      .from("leads")
      .select("id, name, contact, message, status, created_at")
      .eq("business_id", session.businessId)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  return (
    <MessagesClient
      leads={(leads ?? []) as LeadRow[]}
      timezone={business?.timezone ?? "UTC"}
    />
  );
}
