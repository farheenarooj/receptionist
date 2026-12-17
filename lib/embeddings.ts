export function chunkText(
  text: string,
  maxChars = 1600,
  overlapChars = 200,
): string[] {
  const cleaned = text.replace(/\r\n/g, "\n").trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxChars) return [cleaned];

  const chunks: string[] = [];
  let start = 0;

  while (start < cleaned.length) {
    let end = Math.min(start + maxChars, cleaned.length);
    if (end < cleaned.length) {
      const lastBreak = Math.max(
        cleaned.lastIndexOf("\n\n", end),
        cleaned.lastIndexOf(". ", end),
      );
      if (lastBreak > start + maxChars * 0.5) {
        end = lastBreak + 1;
      }
    }
    const slice = cleaned.slice(start, end).trim();
    if (slice) chunks.push(slice);
    if (end >= cleaned.length) break;
    start = Math.max(0, end - overlapChars);
  }

  return chunks;
}

export async function generateEmbedding(text: string): Promise<number[]> {
  const apiKey = process.env.EMBEDDINGS_API_KEY;
  if (!apiKey) {
    throw new Error("EMBEDDINGS_API_KEY is not configured");
  }

  // OpenAI keys start with sk-; otherwise default to Voyage AI
  if (apiKey.startsWith("sk-")) {
    const res = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "text-embedding-3-small",
        input: text,
        dimensions: 1024,
      }),
    });
    if (!res.ok) {
      throw new Error(`OpenAI embeddings error: ${res.status}`);
    }
    const json = (await res.json()) as { data: { embedding: number[] }[] };
    return json.data[0].embedding;
  }

  const res = await fetch("https://api.voyageai.com/v1/embeddings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "voyage-3",
      input: [text],
    }),
  });
  if (!res.ok) {
    throw new Error(`Voyage embeddings error: ${res.status}`);
  }
  const json = (await res.json()) as { data: { embedding: number[] }[] };
  return json.data[0].embedding;
}
