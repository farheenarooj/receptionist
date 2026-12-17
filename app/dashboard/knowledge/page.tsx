import { getStaffSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  KnowledgeClient,
  type KnowledgeDocRow,
} from "@/components/dashboard/knowledge-client";

export default async function KnowledgePage() {
  const session = await getStaffSession();
  if (!session) return null;

  const admin = createAdminClient();
  const [{ data: business }, { data: docs }] = await Promise.all([
    admin
      .from("businesses")
      .select("timezone")
      .eq("id", session.businessId)
      .single(),
    admin
      .from("knowledge_documents")
      .select("id, title, source, created_at")
      .eq("business_id", session.businessId)
      .order("created_at", { ascending: false }),
  ]);

  return (
    <KnowledgeClient
      docs={(docs ?? []) as KnowledgeDocRow[]}
      timezone={business?.timezone ?? "UTC"}
    />
  );
}
