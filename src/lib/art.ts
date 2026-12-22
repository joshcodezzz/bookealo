import type { BusinessCategory } from "@/lib/categories";
import { normalizeText } from "@/lib/search/text";

/** Cada categoría tiene dos objetos 3D propios. El segundo es para estos servicios; el primero, para el resto. */
const SECOND: Record<BusinessCategory, RegExp> = {
  talents: /^(?!.*(?:foto|video|retrato))/,
  mandaos: /armado|armar|mueble|montaje|colgar|\bfila|tramite/,
  hogar: /\baires?\b|clima|refriger/,
  limpieza: /oficina|mudanza|\bobra/,
  belleza: /\bunas\b|manicur|pedicur/,
  bienestar: /yoga|pilates|meditaci/,
  deportes: /padel|tenis/,
  clases: /matemat|ingles|idioma|tutor|refuerzo/,
  mascotas: /paseo|cuido/,
};

/** Objeto para quien todavía no ha subido su foto, según lo que ofrece. */
export function artFor(category: BusinessCategory, texts: string[]): string {
  return `/renders/${category}-${SECOND[category].test(normalizeText(texts.join(" "))) ? 2 : 1}`;
}

/** «/renders/talents-1» → «talents-1»; null si es una foto o no hay nada. */
export function objectName(src: string | null | undefined): string | null {
  return /^\/renders\/([a-z]+-[12])(?:\.\w+)?$/.exec(src ?? "")?.[1] ?? null;
}
