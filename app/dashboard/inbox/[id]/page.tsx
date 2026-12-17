import { getStaffSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  InboxClient,
  type InboxConversation,
} from "@/components/dashboard/inbox-client";

export default async function InboxThreadPage(props: {
  params: Promise<{ id: string }>;
}) {
  const session = await getStaffSession();
  if (!session) return null;

  const { id } = await props.params;
  const admin = createAdminClient();
  const [{ data: business }, { data: conversations }] = await Promise.all([
    admin
      .from("businesses")
      .select("timezone")
      .eq("id", session.businessId)
      .single(),
    admin
      .from("conversations")
      .select(
        "id, session_id, status, visitor_name, visitor_contact, summary, last_message_at, staff_last_read_at",
      )
      .eq("business_id", session.businessId)
      .order("last_message_at", { ascending: false })
      .limit(100),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Inbox</h1>
      <InboxClient
        conversations={(conversations ?? []) as InboxConversation[]}
        selectedId={id}
        timezone={business?.timezone ?? "UTC"}
        mobileThreadOnly
      />
    </div>
  );
}
