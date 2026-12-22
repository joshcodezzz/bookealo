import type { Catalog, CatalogBusiness } from "@/lib/catalog-types";
import { CATEGORY_ORDER } from "@/lib/categories";
import { promoteFeatured } from "@/lib/featured";
import { openingsFrom, slotsOn, type BusyIndex, type Opening } from "@/lib/slots";
import { momentAt, type Moment } from "@/lib/when";

/**
 * El tablero de la portada: quién está libre desde una hora. Va por cercanía en el tiempo y, dentro
 * de la misma hora, alternando categorías para que no salgan tres canchas seguidas.
 */
export function boardFrom(businesses: CatalogBusiness[], from: Moment, busy: BusyIndex, now: number, seed: string): (Opening & { promoted: boolean })[] {
  let openings = openingsFrom(businesses, from, busy, now);
  // De noche casi todo cerró: se completa con lo de mañana en vez de dejar la lista vacía.
  if (openings.length < 5) {
    const seen = new Set(openings.map((o) => o.business.id));
    openings = [...openings, ...openingsFrom(businesses.filter((b) => !seen.has(b.id)), from, busy, now, { maxDays: 3 })];
  }
  const turn = new Map<string, number>();
  const ranked = openings
    .map((opening) => {
      const first = opening.slots[0];
      const hour = (first.date === from.date ? 0 : first.date > from.date ? 24 : 0) + Math.floor((first.minute - (first.date === from.date ? from.minute : 0)) / 60);
      const key = `${hour}|${opening.business.category}`;
      const round = turn.get(key) ?? 0;
      turn.set(key, round + 1);
      return { opening, rank: hour * 1000 + round * 20 + CATEGORY_ORDER.indexOf(opening.business.category) };
    })
    .sort((a, b) => a.rank - b.rank)
    .map(({ opening }) => ({ ...opening, id: opening.business.id, featured: opening.business.featured, listedOnly: opening.business.listedOnly }));
  return promoteFeatured(ranked, `${seed}:tablero`).map(({ business, service, slots, promoted }) => ({ business, service, slots, promoted: Boolean(promoted) }));
}

/** Cuántos negocios tienen una hora que empieza dentro de la siguiente hora. */
export function freeCount(businesses: CatalogBusiness[], from: Moment, busy: BusyIndex, now: number): number {
  return businesses.filter((b) => b.services.some((s) => slotsOn(s, from.date, busy, now).some((slot) => slot.minute >= from.minute && slot.minute < from.minute + 60))).length;
}

/**
 * Las filas del primer dibujo, en el orden que tenía el tablero cuando se hizo la página. Van sin
 * horas, porque la página puede ser vieja; sirven para que nada cambie de lugar al llegar la hora real.
 */
export function boardPreview(catalog: Catalog, busy: BusyIndex, limit: number): { business: CatalogBusiness; service: CatalogBusiness["services"][number]; slots: null; promoted: boolean }[] {
  if (!catalog.at) return [];
  const from = momentAt(catalog.at);
  return boardFrom(catalog.businesses, from, busy, catalog.at / 1000, from.date)
    .slice(0, limit)
    .map((row) => ({ ...row, slots: null }));
}
