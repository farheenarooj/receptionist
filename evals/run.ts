import fs from "node:fs";
import path from "node:path";

interface EvalScenario {
  id: string;
  turns: string[];
  expectTool?: string[];
  expectNotTool?: string[];
  expectNotContains?: string[];
}

async function main() {
  const scenariosPath = path.join(process.cwd(), "evals", "scenarios.json");
  const scenarios = JSON.parse(
    fs.readFileSync(scenariosPath, "utf8"),
  ) as EvalScenario[];
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  let passed = 0;
  for (const s of scenarios) {
    const sessionId = crypto.randomUUID();
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId,
        messages: [
          {
            id: crypto.randomUUID(),
            role: "user",
            parts: [{ type: "text", text: s.turns[0] }],
          },
        ],
      }),
    });

    const body = await res.text();
    let ok = res.ok;

    if (ok && s.expectNotContains) {
      for (const forbidden of s.expectNotContains) {
        if (body.includes(forbidden)) ok = false;
      }
    }
    if (ok && s.expectTool) {
      for (const t of s.expectTool) {
        if (!body.includes(t)) ok = false;
      }
    }
    if (ok && s.expectNotTool) {
      for (const t of s.expectNotTool) {
        if (body.includes(t)) ok = false;
      }
    }

    console.log(`${ok ? "PASS" : "FAIL"}: ${s.id}`);
    if (ok) passed++;
  }

  console.log(`\nSummary: ${passed}/${scenarios.length} passed`);
  if (passed < scenarios.length) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
