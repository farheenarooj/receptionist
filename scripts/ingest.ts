import fs from "node:fs";
import path from "node:path";
import { createAdminClient } from "../lib/supabase/admin";
import { chunkText, generateEmbedding } from "../lib/embeddings";

async function main() {
  const dirArg = process.argv[2] ?? "./kb";
  const kbDir = path.resolve(process.cwd(), dirArg);
  if (!fs.existsSync(kbDir)) {
    console.error(`Directory not found: ${kbDir}`);
    process.exit(1);
  }

  const admin = createAdminClient();
  const { data: business } = await admin
    .from("businesses")
    .select("id")
    .order("created_at", { ascending: true })
    .limit(1)
    .single();

  if (!business) {
    console.error("No business found in database.");
    process.exit(1);
  }

  const files = fs
    .readdirSync(kbDir)
    .filter((f) => f.endsWith(".md") || f.endsWith(".txt"));

  const hasEmbeddings = Boolean(process.env.EMBEDDINGS_API_KEY);
  for (const file of files) {
    const content = fs.readFileSync(path.join(kbDir, file), "utf8");
    const title = file.replace(/\.(md|txt)$/, "");

    const { data: doc, error } = await admin
      .from("knowledge_documents")
      .insert({
        business_id: business.id,
        title,
        source: `cli:${file}`,
      })
      .select("id")
      .single();

    if (error || !doc) {
      console.error(`Failed to insert doc ${file}:`, error);
      continue;
    }

    const chunks = chunkText(content);
    const rows = await Promise.all(
      chunks.map(async (chunk) => ({
        business_id: business.id,
        document_id: doc.id,
        content: chunk,
        embedding: hasEmbeddings ? await generateEmbedding(chunk) : null,
      })),
    );

    await admin.from("knowledge_chunks").insert(rows);
    console.log(`Ingested ${file}: ${rows.length} chunk(s)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
