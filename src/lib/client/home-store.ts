"use client";

import { useSyncExternalStore } from "react";
import { isBusinessCategory, type BusinessCategory } from "@/lib/categories";

/**
 * Lo que la persona está buscando en la portada. Vive en la dirección (`/?q=…&zona=…&categoria=…&hoy=1`):
 * así se puede compartir, y al volver de un negocio la lista sigue como estaba.
 */
export type HomeFilters = { q: string; zone: string | null; category: BusinessCategory | null; today: boolean };

export const NO_FILTERS: HomeFilters = { q: "", zone: null, category: null, today: false };

let state: HomeFilters = NO_FILTERS;
/** La parte de consulta que ya está reflejada en `state`. */
let search = "";
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function parse(text: string): HomeFilters {
  const params = new URLSearchParams(text);
  const category = params.get("categoria");
  return {
    q: (params.get("q") ?? "").slice(0, 200),
    zone: params.get("zona"),
    category: isBusinessCategory(category) ? category : null,
    today: params.get("hoy") === "1",
  };
}

function format({ q, zone, category, today }: HomeFilters): string {
  const params = new URLSearchParams();
  if (q.trim()) params.set("q", q.trim());
  if (zone) params.set("zona", zone);
  if (category) params.set("categoria", category);
  if (today) params.set("hoy", "1");
  const text = params.toString();
  return text ? `?${text}` : "";
}

function snapshot(): HomeFilters {
  if (window.location.pathname === "/" && window.location.search !== search) {
    search = window.location.search;
    state = parse(search);
  }
  return state;
}

function syncAddress() {
  if (window.location.pathname !== "/") return;
  const next = format(state);
  if (next === window.location.search) return;
  search = next;
  try {
    window.history.replaceState(null, "", `/${next}`);
  } catch {
    // Safari limita cuántas veces por minuto se cambia la dirección; el siguiente cambio la pone al día.
  }
}

export function setHomeFilters(change: Partial<HomeFilters>) {
  state = { ...snapshot(), ...change };
  listeners.forEach((listener) => listener());
  clearTimeout(timer);
  timer = setTimeout(syncAddress, 250);
}

/** Vuelve a la portada completa (el logo y «Inicio»). */
export function resetHome() {
  if (state !== NO_FILTERS) setHomeFilters(NO_FILTERS);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
}

export function useHomeFilters(): HomeFilters {
  return useSyncExternalStore(subscribe, snapshot, () => NO_FILTERS);
}

/** Adonde lleva «Volver» desde un negocio: a la lista tal como se dejó. */
export function useHomeHref(): string {
  return useSyncExternalStore(subscribe, () => `/${format(state)}`, () => "/");
}

/** Lleva el cursor a la caja de búsqueda si ya se está en la portada. Devuelve si pudo. */
export function focusSearch(): boolean {
  const input = document.getElementById("bk-buscar");
  if (!input) return false;
  window.scrollTo({ top: 0, behavior: "smooth" });
  input.focus({ preventScroll: true });
  return true;
}
