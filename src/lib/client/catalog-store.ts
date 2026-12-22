"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { BusyRange, Catalog } from "@/lib/catalog-types";
import { useNow } from "@/lib/client/now";
import { indexBusy, type BusyIndex } from "@/lib/slots";

/**
 * Cada página estática trae una foto del catálogo. Este almacén se queda con la más reciente, la
 * refresca en segundo plano y la comparte entre páginas, para que las horas libres sean de ahora.
 */
const REFRESH_AFTER_MS = 45_000;
const TRUST_MS = 10 * 60_000;
/** La red de entrega contesta primero con lo que tenía guardado y lo rehace detrás: si vino viejo, se pide otra vez. */
const STALE_ANSWER_MS = 90_000;
const ASK_AGAIN_MS = 2_500;

type State = { catalog: Catalog | null; checkedAt: number };

let state: State = { catalog: null, checkedAt: 0 };
let pending: Promise<void> | null = null;
let askedAgain = false;
// Turnos reservados en esta visita: se tapan al momento, aunque la foto todavía no los traiga.
const mine: BusyRange[] = [];
const listeners = new Set<() => void>();

const withMine = (catalog: Catalog): Catalog => (mine.length ? { ...catalog, busy: [...catalog.busy, ...mine] } : catalog);

function set(next: State) {
  state = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

const ageOf = (catalog: Catalog | null) => (catalog && catalog.at ? Date.now() - catalog.at : Number.POSITIVE_INFINITY);

export function refreshNow(): Promise<void> {
  pending ??= fetch("/api/catalog", { headers: { accept: "application/json" } })
    .then(async (response) => {
      if (!response.ok) return;
      const next = (await response.json()) as Catalog;
      if (next.error || !next.at) return;
      const newest = state.catalog && state.catalog.at > next.at ? state.catalog : withMine(next);
      set({ catalog: newest, checkedAt: Date.now() });
      askedAgain = !askedAgain && ageOf(next) > STALE_ANSWER_MS;
      if (askedAgain) setTimeout(() => void refreshNow(), ASK_AGAIN_MS);
    })
    .catch(() => undefined)
    .finally(() => {
      pending = null;
    });
  return pending;
}

function refreshIfOld() {
  if (document.visibilityState !== "visible") return;
  if (ageOf(state.catalog) > REFRESH_AFTER_MS && Date.now() - state.checkedAt > REFRESH_AFTER_MS) void refreshNow();
}

/** Tapa un turno recién reservado (o que alguien más tomó) sin esperar a la siguiente foto. */
export function markBusy(range: BusyRange) {
  mine.push(range);
  if (state.catalog) set({ ...state, catalog: { ...state.catalog, busy: [...state.catalog.busy, range] } });
}

export type LiveCatalog = Catalog & {
  busyIndex: BusyIndex;
  now: number;
  /** false mientras no se pueda asegurar qué horas están libres (página vieja sin refrescar) */
  ready: boolean;
};

export function useLiveCatalog(initial: Catalog): LiveCatalog {
  const now = useNow();
  const current = useSyncExternalStore(subscribe, () => state, () => null);

  useEffect(() => {
    if (initial.at && !initial.partial && (!state.catalog || initial.at > state.catalog.at)) set({ catalog: withMine(initial), checkedAt: state.checkedAt });
    refreshIfOld();
    const interval = setInterval(refreshIfOld, 60_000);
    document.addEventListener("visibilitychange", refreshIfOld);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshIfOld);
    };
  }, [initial]);

  const catalog = current?.catalog && current.catalog.at >= initial.at ? current.catalog : initial;
  const checkedAt = current?.checkedAt ?? 0;
  const busyIndex = useMemo(() => indexBusy(catalog.busy), [catalog.busy]);
  const ready = now > 0 && catalog.at > 0 && (now * 1000 - catalog.at < TRUST_MS || now * 1000 - checkedAt < TRUST_MS);
  return useMemo(() => ({ ...catalog, busyIndex, now, ready }), [catalog, busyIndex, now, ready]);
}
