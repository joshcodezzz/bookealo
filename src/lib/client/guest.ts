"use client";

import { useSyncExternalStore } from "react";

/** Nombre y teléfono de la última reserva sin cuenta hecha en este dispositivo: la próxima son dos toques. */
const GUEST_KEY = "bk-guest";
/** Reservas hechas sin cuenta en este dispositivo, para volver a encontrarlas. */
const TICKETS_KEY = "bk-reservas";

export type SavedTicket = { id: string; service: string; business: string; cover?: string | null; demo?: boolean; start: number; end?: number };

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    return (JSON.parse(localStorage.getItem(key) ?? "null") as T) ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Sin almacenamiento: la próxima vez se vuelve a escribir.
  }
}

export function readGuest(): { name: string; phone: string } {
  const saved = read<{ name?: unknown; phone?: unknown }>(GUEST_KEY, {});
  return {
    name: typeof saved.name === "string" ? saved.name.slice(0, 80) : "",
    phone: typeof saved.phone === "string" ? saved.phone.slice(0, 20) : "",
  };
}

export function saveGuest(name: string, phone: string) {
  write(GUEST_KEY, { name: name.trim(), phone: phone.trim() });
}

const listeners = new Set<() => void>();
const NONE: SavedTicket[] = [];
let cachedRaw: string | null = null;
let cached: SavedTicket[] = NONE;

function tickets(): SavedTicket[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(TICKETS_KEY);
  } catch {
    return NONE;
  }
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  const list = read<SavedTicket[]>(TICKETS_KEY, NONE);
  const now = Date.now() / 1000;
  cached = Array.isArray(list) ? list.filter((t) => t && typeof t.id === "string" && t.start > now - 86400).sort((a, b) => a.start - b.start) : NONE;
  return cached;
}

export function saveTicket(ticket: SavedTicket) {
  write(TICKETS_KEY, [ticket, ...tickets().filter((t) => t.id !== ticket.id)].slice(0, 10));
  listeners.forEach((listener) => listener());
}

export function forgetTicket(id: string) {
  write(TICKETS_KEY, tickets().filter((t) => t.id !== id));
  listeners.forEach((listener) => listener());
}

/** Reservas por venir guardadas en este dispositivo (solo de quien reservó sin cuenta). */
export function useSavedTickets(): SavedTicket[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      window.addEventListener("storage", listener);
      return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", listener);
      };
    },
    tickets,
    () => NONE,
  );
}
