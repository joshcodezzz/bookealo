import { llmsTxt } from "@/lib/agent/markdown";

// Instrucciones para agentes (formato llmstxt.org), servidas en /llms.txt (reescritura en next.config.ts).
// Es texto fijo: se genera al compilar.
export const dynamic = "force-static";

export function GET() {
  return new Response(llmsTxt(), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
