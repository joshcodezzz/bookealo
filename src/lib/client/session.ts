"use client";

import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import type { SessionInfo } from "@/lib/session-types";

/**
 * La sesión se lee en el navegador para que las páginas públicas sean las mismas para todos y
 * salgan de la red de entrega sin pasar por el servidor. Quien no tiene cuenta no hace ninguna
 * petición: basta con ver que no está la cookie. Los permisos se comprueban siempre en el servidor.
 */
type State = { status: "unknown" | "guest" | "ready"; session: SessionInfo | null; key: string };

const STORAGE = "bk-session";
const GUEST: State = { status: "guest", session: null, key: "" };
const UNKNOWN: State = { status: "unknown", session: null, key: "" };

let state: State = UNKNOWN;
let checkedPath = "";
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  // La misma marca que pone el guion de <head>: reserva el lugar de la cuenta y de la barra inferior.
  if (next.status === "ready") document.documentElement.dataset.member = "";
  else if (next.status === "guest") delete document.documentElement.dataset.member;
  listeners.forEach((listener) => listener());
}

/** Huella de la cookie de sesión: cambia al entrar, al salir y al renovarse. */
function cookieKey(): string {
  const parts = document.cookie.split("; ").filter((c) => /^sb-[^=]*-auth-token(\.\d+)?=/.test(c));
  if (!parts.length) return "";
  const text = parts.join("");
  let hash = 5381;
  for (let i = 0; i < text.length; i += 1) hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0;
  return `${text.length}.${hash}`;
}

async function load(key: string) {
  try {
    const response = await fetch("/api/session", { cache: "no-store" });
    const { session } = (await response.json()) as { session: SessionInfo | null };
    set(session ? { status: "ready", session, key: cookieKey() || key } : { ...GUEST, key });
    if (session) localStorage.setItem(STORAGE, JSON.stringify(session));
    else localStorage.removeItem(STORAGE);
  } catch {
    if (state.status === "unknown") set({ ...GUEST, key });
  }
}

function check(path: string) {
  const key = cookieKey();
  if (!key) {
    if (state.status !== "guest") {
      set(GUEST);
      try {
        localStorage.removeItem(STORAGE);
      } catch {
        // Sin almacenamiento: no hay nada que limpiar.
      }
    }
    return;
  }
  const changed = key !== state.key;
  if (!changed && checkedPath === path) return;
  checkedPath = path;
  if (state.status === "unknown") {
    // Mientras llega la respuesta se muestra lo último que se supo en este dispositivo.
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE) ?? "null") as SessionInfo | null;
      if (saved?.role) set({ status: "ready", session: saved, key });
    } catch {
      // Guardado ilegible: se espera la respuesta.
    }
  }
  void load(key);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function useSession(): { status: State["status"]; session: SessionInfo | null } {
  const pathname = usePathname();
  const value = useSyncExternalStore(subscribe, () => state, () => UNKNOWN);
  useEffect(() => check(pathname), [pathname]);
  return value;
}
