"use client";

/** Lo que alguien va escribiendo en «Publica tu negocio». Queda en su dispositivo hasta que lo envía. */
export type ApplicationDraft = {
  businessName: string;
  category: string;
  zone: string;
  phone: string;
  instagram: string;
  mapsUrl: string;
  description: string;
  servicesText: string;
};

export const EMPTY_DRAFT: ApplicationDraft = { businessName: "", category: "", zone: "", phone: "", instagram: "", mapsUrl: "", description: "", servicesText: "" };

const KEY = "bk-solicitud";

export function readDraft(): ApplicationDraft {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Record<string, unknown> | null;
    if (!saved || typeof saved !== "object") return EMPTY_DRAFT;
    return Object.fromEntries(Object.keys(EMPTY_DRAFT).map((key) => [key, typeof saved[key] === "string" ? (saved[key] as string).slice(0, 600) : ""])) as ApplicationDraft;
  } catch {
    return EMPTY_DRAFT;
  }
}

export function saveDraft(draft: ApplicationDraft) {
  try {
    localStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    // Sin almacenamiento: el borrador dura lo que dure la página abierta.
  }
}

export function clearDraft() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nada que limpiar.
  }
}
