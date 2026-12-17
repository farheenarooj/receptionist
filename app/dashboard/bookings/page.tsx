import { getStaffSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  BookingsClient,
  type BookingRow,
} from "@/components/dashboard/bookings-client";

export default async function BookingsPage() {
  const session = await getStaffSession();
  if (!session) return null;

  const admin = createAdminClient();
  const [{ data: business }, { data: bookings }] = await Promise.all([
    admin
      .from("businesses")
      .select("timezone")
      .eq("id", session.businessId)
      .single(),
    admin
      .from("bookings")
      .select(
        "id, reference_code, customer_name, customer_email, customer_phone, start_at, status, services(name)",
      )
      .eq("business_id", session.businessId)
      .order("start_at", { ascending: false })
      .limit(100),
  ]);

  return (
    <BookingsClient
      bookings={(bookings ?? []) as unknown as BookingRow[]}
      timezone={business?.timezone ?? "UTC"}
    />
  );
}
