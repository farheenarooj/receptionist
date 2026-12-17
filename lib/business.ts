import { createAdminClient } from "@/lib/supabase/admin";
import type { BusinessContext, ServiceContext } from "@/lib/agent/prompt";

export async function getDefaultBusinessAndServices(): Promise<{
  business: BusinessContext;
  services: ServiceContext[];
}> {
  const admin = createAdminClient();
  const businessId = process.env.DEFAULT_BUSINESS_ID;

  const businessQuery = businessId
    ? admin.from("businesses").select("*").eq("id", businessId).single()
    : admin.from("businesses").select("*").order("created_at", { ascending: true }).limit(1).single();

  const { data: business, error: bErr } = await businessQuery;
  if (bErr || !business) {
    throw new Error("No business configured in database");
  }

  const { data: services } = await admin
    .from("services")
    .select("id, name, description, duration_minutes, buffer_minutes, price_text")
    .eq("business_id", business.id)
    .eq("active", true)
    .order("name", { ascending: true });

  return {
    business: business as BusinessContext,
    services: (services ?? []) as ServiceContext[],
  };
}
