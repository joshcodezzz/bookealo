import type { BusinessCategory } from "@/lib/categories";
import { normalizeText } from "@/lib/search/text";

/** Cada categoría tiene dos fotos propias. La segunda es para estos servicios; la primera, para el resto. */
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

/** Foto propia para quien todavía no ha subido la suya, según lo que ofrece. */
export function artFor(category: BusinessCategory, texts: string[]): string {
  return `/renders/${category}-${SECOND[category].test(normalizeText(texts.join(" "))) ? 2 : 1}`;
}
