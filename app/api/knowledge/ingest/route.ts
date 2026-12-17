import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { chunkText, generateEmbedding } from "@/lib/embeddings";

const IngestSchema = z.object({
  documentId: z.string().uuid().optional(),
  title: z.string().min(2).max(200),
  content: z.string().min(10).max(50000),
  source: z.string().max(200).optional(),
});

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: membership } = await admin
    .from("business_members")
    .select("business_id, role")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (!membership) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = IngestSchema.safeParse(await req.json());
  if (!body.success) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  const { documentId, title, content, source } = body.data;
  const businessId = membership.business_id;

  let docId = documentId;
  if (docId) {
    await admin
      .from("knowledge_documents")
      .update({ title, source: source ?? "dashboard" })
      .eq("id", docId)
      .eq("business_id", businessId);
    await admin
      .from("knowledge_chunks")
      .delete()
      .eq("document_id", docId)
      .eq("business_id", businessId);
  } else {
    const { data: doc, error: docErr } = await admin
      .from("knowledge_documents")
      .insert({
        business_id: businessId,
        title,
        source: source ?? "dashboard",
      })
      .select("id")
      .single();

    if (docErr || !doc) {
      return Response.json({ error: "Failed to save document" }, { status: 500 });
    }
    docId = doc.id;
  }

  const chunks = chunkText(content);
  const hasEmbeddingsKey = Boolean(process.env.EMBEDDINGS_API_KEY);

  const rows = await Promise.all(
    chunks.map(async (chunk) => ({
      business_id: businessId,
      document_id: docId!,
      content: chunk,
      embedding: hasEmbeddingsKey ? await generateEmbedding(chunk) : null,
    })),
  );

  const { error: chunkErr } = await admin.from("knowledge_chunks").insert(rows);
  if (chunkErr) {
    return Response.json({ error: "Failed to save chunks" }, { status: 500 });
  }

  return Response.json({
    ok: true,
    documentId: docId,
    chunksCreated: rows.length,
  });
}
