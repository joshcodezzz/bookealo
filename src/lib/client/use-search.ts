"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import type { LiveCatalog } from "@/lib/client/catalog-store";
import { chipsFor, hasFilters, needsHelp, search, understand, withReading, withoutChips, type Chip, type ChipKey, type Intent, type Reading, type SearchResult } from "@/lib/search/engine";
import { normalizeText } from "@/lib/search/text";
import { momentAt } from "@/lib/when";

/** Respuestas de la IA de esta visita: la misma frase no se pregunta dos veces. */
const answered = new Map<string, Reading | null>();

export type LiveSearch = {
  intent: Intent | null;
  result: SearchResult | null;
  chips: Chip[];
  /** Se está consultando a la IA; mientras tanto se muestra lo que entendió el motor local */
  thinking: boolean;
  /** El orden de los resultados lo decidió la IA */
  assisted: boolean;
};

const NOTHING: LiveSearch = { intent: null, result: null, chips: [], thinking: false, assisted: false };

export function useSearch(query: string, catalog: LiveCatalog, drop: ReadonlySet<ChipKey>): LiveSearch {
  const text = useDeferredValue(query);
  const key = normalizeText(text);
  const [, refresh] = useState(0);
  const { businesses, busyIndex, now } = catalog;
  const moment = useMemo(() => momentAt(now * 1000), [now]);

  const base = useMemo(() => (key.length >= 2 && now ? understand(text, businesses, moment) : null), [key, text, businesses, moment, now]);
  const needs = base !== null && needsHelp(base);

  useEffect(() => {
    if (!needs || answered.has(key)) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/ai-search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: text }),
          signal: controller.signal,
        });
        const data = response.ok ? ((await response.json()) as { reading: Reading | null }) : null;
        answered.set(key, data?.reading ?? null);
      } catch {
        if (controller.signal.aborted) return;
        answered.set(key, null);
      }
      refresh((n) => n + 1);
    }, 380);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [needs, key, text]);

  const reading = needs ? answered.get(key) : null;

  return useMemo(() => {
    if (!base) return NOTHING;
    const intent = withoutChips(withReading(base, reading ?? null), drop);
    if (drop.size && !intent.concepts.length && !intent.names.length && !intent.picks && !hasFilters(intent)) return NOTHING;
    const result = search(intent, businesses, busyIndex, now, moment);
    return {
      intent,
      result,
      chips: chipsFor(intent, result.window, businesses, moment.date),
      thinking: needs && reading === undefined,
      assisted: Boolean(reading?.picks.length) && !drop.has("what"),
    };
  }, [base, reading, needs, drop, businesses, busyIndex, now, moment]);
}
