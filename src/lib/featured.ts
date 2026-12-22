/**
 * Destacado: un negocio paga USD 25 por 30 días para aparecer primero donde el cliente ya está
 * eligiendo. Reglas:
 *   · Solo se adelanta dentro de una lista que ya coincide con lo que se busca (categoría, zona,
 *     búsqueda): pagar no mete un negocio donde no corresponde.
 *   · Como máximo uno por cada seis resultados, y siempre al menos uno si hay destacados.
 *   · Solo negocios que reciben reservas (nunca fichas informativas).
 *   · Si hay más destacados que lugares, rotan cada día.
 *   · El que se adelanta lleva la etiqueta «Destacado».
 */

export const FEATURED_PRICE_USD = 25;
export const FEATURED_DAYS = 30;
/** Un lugar destacado por cada tantos resultados. */
export const FEATURED_EVERY = 6;

export function isFeaturedActive(until: string | null | undefined, now: number = Date.now()): boolean {
  if (!until) return false;
  const time = Date.parse(until);
  return Number.isFinite(time) && time > now;
}

type Promotable = { id: string; featured?: boolean; listedOnly?: boolean };

/** Número estable a partir de un texto (FNV-1a): ordena igual en el servidor y en el navegador. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Pone primero los destacados que caben y marca solo esos con `promoted`. El resto conserva su
 * orden. `seed` cambia cada día (y por estante) para que los destacados se turnen.
 */
export function promoteFeatured<T extends Promotable>(list: T[], seed: string): (T & { promoted?: boolean })[] {
  const eligible = list.filter((item) => item.featured && !item.listedOnly);
  if (eligible.length === 0) return list;

  const slots = Math.max(1, Math.floor(list.length / FEATURED_EVERY));
  const chosen = [...eligible]
    .sort((a, b) => hash(`${seed}:${a.id}`) - hash(`${seed}:${b.id}`))
    .slice(0, slots);
  const chosenIds = new Set(chosen.map((item) => item.id));

  return [
    ...chosen.map((item) => ({ ...item, promoted: true })),
    ...list.filter((item) => !chosenIds.has(item.id)).map((item) => ({ ...item, promoted: false })),
  ];
}

/** Fecha de Panamá (AAAA-MM-DD): la rotación cambia una vez al día. */
export function featuredSeed(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Panama" }).format(now);
}
