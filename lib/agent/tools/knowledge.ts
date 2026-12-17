import { tool } from "ai";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateEmbedding } from "@/lib/embeddings";

export function createKnowledgeTools(businessId: string) {
  return {
    search_knowledge_base: tool({
      description:
        "Search the business knowledge base for FAQs, hours, policies, location, and service details.",
      inputSchema: z.object({
        query: z.string().min(2).max(200),
      }),
      execute: async ({ query }) => {
        try {
          if (!process.env.EMBEDDINGS_API_KEY) {
            // Fallback text search when embeddings API key is not configured
            const admin = createAdminClient();
            const { data, error } = await admin
              .from("knowledge_chunks")
              .select("id, content, knowledge_documents!inner(title)")
              .eq("business_id", businessId)
              .ilike("content", `%${query}%`)
              .limit(4);

            if (error) {
              return {
                ok: false,
                error: { code: "INTERNAL", message: "Knowledge search failed." },
              };
            }
            const chunks = (data ?? []).map((row) => ({
              id: row.id,
              title:
                (row.knowledge_documents as unknown as { title: string })?.title ??
                "FAQ",
              content: row.content,
              score: 0.75,
            }));
            return { ok: true, data: { chunks } };
          }

          const embedding = await generateEmbedding(query);
          const admin = createAdminClient();
          const { data, error } = await admin.rpc("match_chunks", {
            p_business_id: businessId,
            p_embedding: embedding,
            p_limit: 4,
            p_min_similarity: 0.7,
          });

          if (error) {
            return {
              ok: false,
              error: { code: "INTERNAL", message: "Knowledge search failed." },
            };
          }

          const chunks = (data ?? []).map(
            (row: { id: string; title: string; content: string; similarity: number }) => ({
              id: row.id,
              title: row.title,
              content: row.content,
              score: row.similarity,
            }),
          );

          return { ok: true, data: { chunks } };
        } catch (err) {
          console.error("[tool:search_knowledge_base]", err);
          return {
            ok: false,
            error: {
              code: "INTERNAL",
              message: "Unable to search the knowledge base right now.",
            },
          };
        }
      },
    }),
  };
}
