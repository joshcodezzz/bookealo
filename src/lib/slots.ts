import type { BusyRange, CatalogBusiness, CatalogService } from "@/lib/catalog-types";
import { addDaysToDateString, getPanamaDayOfWeek } from "@/lib/dates";
import { BOOKING_DAYS, dayDiff, epochOf, type Moment } from "@/lib/when";

/**
 * Horas libres calculadas en el navegador, sin pedirle nada al servidor: salen del horario del
 * servicio y de las horas ocupadas del catálogo. Es la misma cuenta que `computeAvailableSlots`
 * (que el servidor repite antes de guardar una reserva); hay una prueba que las compara.
 */
export type Slot = { date: string; minute: number; end: number };

export type BusyIndex = Map<string, [number, number][]>;

export function indexBusy(busy: BusyRange[]): BusyIndex {
  const index: BusyIndex = new Map();
  for (const [service, start, end] of busy) {
    const list = index.get(service);
    if (list) list.push([start, end]);
    else index.set(service, [[start, end]]);
  }
  return index;
}

export function slotsOn(service: Pick<CatalogService, "id" | "minutes" | "week">, date: string, busy: BusyIndex, nowSeconds: number): Slot[] {
  const hours = service.week[getPanamaDayOfWeek(date)];
  if (!hours || service.minutes <= 0) return [];
  const midnight = epochOf(date, 0);
  const taken = busy.get(service.id) ?? [];
  const slots: Slot[] = [];
  for (let minute = hours[0]; minute + service.minutes <= hours[1]; minute += service.minutes) {
    const start = midnight + minute * 60;
    if (start <= nowSeconds) continue;
    const end = start + service.minutes * 60;
    if (taken.some(([a, b]) => start < b && end > a)) continue;
    slots.push({ date, minute, end: minute + service.minutes });
  }
  return slots;
}

/** Los primeros `count` turnos libres desde un momento, siguiendo a los días siguientes si hace falta. */
export function nextSlots(service: Pick<CatalogService, "id" | "minutes" | "week">, from: Moment, busy: BusyIndex, nowSeconds: number, count = 3, maxDays = BOOKING_DAYS): Slot[] {
  const today = new Date((nowSeconds - 5 * 3600) * 1000).toISOString().slice(0, 10);
  const found: Slot[] = [];
  for (let i = 0; i < maxDays && found.length < count; i += 1) {
    const date = addDaysToDateString(from.date, i);
    // La base solo acepta reservas dentro de los próximos 14 días.
    if (dayDiff(today, date) >= BOOKING_DAYS) break;
    for (const slot of slotsOn(service, date, busy, nowSeconds)) {
      if (i === 0 && slot.minute < from.minute) continue;
      found.push(slot);
      if (found.length === count) break;
    }
  }
  return found;
}

/** Orden en el tiempo: negativo si `a` va antes. */
export function compareSlots(a: Slot, b: Slot): number {
  return a.date === b.date ? a.minute - b.minute : a.date < b.date ? -1 : 1;
}

export type Opening = { business: CatalogBusiness; service: CatalogService; slots: Slot[] };

/** El servicio de cada negocio que abre más pronto desde un momento dado, con sus próximos turnos. */
export function openingsFrom(businesses: CatalogBusiness[], from: Moment, busy: BusyIndex, nowSeconds: number, options: { count?: number; maxDays?: number } = {}): Opening[] {
  const openings: Opening[] = [];
  for (const business of businesses) {
    let best: Opening | null = null;
    for (const service of business.services) {
      const slots = nextSlots(service, from, busy, nowSeconds, options.count ?? 3, options.maxDays ?? 1);
      if (slots.length && (!best || compareSlots(slots[0], best.slots[0]) < 0)) best = { business, service, slots };
    }
    if (best) openings.push(best);
  }
  return openings.sort((a, b) => compareSlots(a.slots[0], b.slots[0]));
}
