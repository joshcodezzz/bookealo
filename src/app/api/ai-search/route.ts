import { NextResponse } from "next/server";
import { getCatalog } from "@/lib/catalog";
import type { Reading } from "@/lib/search/engine";
import { buildOptions, buildPrompt, parseReading, withoutPersonalData } from "@/lib/search/reading";
import { normalizeText } from "@/lib/search/text";
import { momentAt } from "@/lib/when";

/**
 * Segunda opinión del buscador: solo se llama cuando el motor local (`src/lib/search/engine.ts`) no
 * reconoce lo que la persona necesita. Devuelve servicios del catálogo, nunca texto del modelo.
 *
 * Usa cualquier API compatible con OpenAI. Variables de entorno (solo servidor):
 *   AI_API_KEY   clave del proveedor (sin ella el buscador sigue funcionando con el motor local)
 *   AI_BASE_URL  por defecto https://api.deepseek.com
 *   AI_MODEL     por defecto deepseek-flash
 *
 * El modelo nunca ve datos de clientes: la frase va sin correos ni teléfonos, junto a la lista pública
 * de servicios.
 */
const MAX_QUERY = 200;
const TIMEOUT_MS = 6000;

// Límite simple por IP (por instancia del servidor) para que nadie gaste la cuota.
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 20;
const hits = new Map<string, { count: number; start: number }>();

// Las mismas frases se repiten mucho: la respuesta se guarda diez minutos.
const CACHE_MS = 10 * 60_000;
const answers = new Map<string, { at: number; reading: Reading }>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || now - entry.start > WINDOW_MS) {
    if (hits.size > 5000) hits.clear();
    hits.set(ip, { count: 1, start: now });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_PER_WINDOW;
}

// `reason` explica (sin datos sensibles) por qué no respondió la IA; sirve para diagnosticar.
const without = (reason: string) => NextResponse.json({ reading: null, reason });

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 });
  }
  const raw = body && typeof body === "object" ? (body as { query?: unknown }).query : null;
  const query = typeof raw === "string" ? withoutPersonalData(raw.slice(0, MAX_QUERY)) : "";
  if (query.length < 3) return NextResponse.json({ error: "Escribe algo para buscar." }, { status: 400 });

  const now = momentAt(Date.now());
  const key = `${now.date}|${normalizeText(query)}`;
  const saved = answers.get(key);
  if (saved && Date.now() - saved.at < CACHE_MS) return NextResponse.json({ reading: saved.reading });

  const apiKey = process.env.AI_API_KEY ?? process.env.DEEPSEEK_API_KEY;
  if (!apiKey) return without("no_key");
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (rateLimited(ip)) return without("rate_limited");

  const { businesses } = await getCatalog();
  const options = buildOptions(businesses);
  if (!options.length) return without("empty_catalog");
  const zones = [...new Set(businesses.flatMap((b) => (b.zone ? [b.zone] : [])))];

  const baseUrl = (process.env.AI_BASE_URL ?? "https://api.deepseek.com").replace(/\/+$/, "");
  const model = process.env.AI_MODEL ?? "deepseek-flash";
  const messages = [
    { role: "system", content: buildPrompt(options, zones, now) },
    { role: "user", content: query },
  ];
  const ask = (extras: Record<string, unknown>) =>
    fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      // Margen para modelos que razonan antes de responder.
      body: JSON.stringify({ model, temperature: 0, max_tokens: 800, messages, ...extras }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

  try {
    let response = await ask({ response_format: { type: "json_object" }, ...(/gpt-oss/.test(model) ? { reasoning_effort: "low" } : {}) });
    // Algunos modelos no aceptan esas opciones: se reintenta sin ellas (el texto ya pide solo JSON).
    if (response.status === 400) response = await ask({});
    if (!response.ok) return without(`http_${response.status}`);

    const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const content = data.choices?.[0]?.message?.content ?? "";
    const reading = parseReading(JSON.parse(content.slice(content.indexOf("{"), content.lastIndexOf("}") + 1)), options, businesses, now);
    if (!reading) return without("invalid");
    if (answers.size > 500) answers.clear();
    answers.set(key, { at: Date.now(), reading });
    return NextResponse.json({ reading });
  } catch (error) {
    return without(error instanceof Error && /abort|timeout/i.test(error.name) ? "timeout" : "error");
  }
}
