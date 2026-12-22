import { DAY_NAMES_FULL, DAY_NAMES_SHORT, addDaysToDateString, getPanamaDayOfWeek } from "@/lib/dates";

/**
 * Fechas y horas de Panamá sin Intl: se usan cientos de veces por pantalla y tienen que dar
 * exactamente lo mismo en el servidor y en el navegador. Panamá es UTC-5 todo el año.
 */
const OFFSET_S = 5 * 3600;
const NBSP = "\u00a0";

export type Moment = { date: string; minute: number };

export function momentAt(ms: number): Moment {
  const local = new Date(ms - OFFSET_S * 1000);
  return { date: local.toISOString().slice(0, 10), minute: local.getUTCHours() * 60 + local.getUTCMinutes() };
}

/** Segundos desde 1970 de una fecha y un minuto del día en Panamá. */
export function epochOf(date: string, minute: number): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 1000 + OFFSET_S + minute * 60;
}

/** 1080 → «6:00 p. m.» */
export function formatMinute(minute: number): string {
  const m = ((minute % 1440) + 1440) % 1440;
  const hour = Math.floor(m / 60);
  return `${hour % 12 || 12}:${String(m % 60).padStart(2, "0")}${NBSP}${hour < 12 ? "a." : "p."}${NBSP}m.`;
}

/** 1080 → «18:00», como lo guarda la base */
export function minuteToClock(minute: number): string {
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}

export function clockToMinute(clock: string): number | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(clock);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function dayDiff(from: string, to: string): number {
  return Math.round((epochOf(to, 0) - epochOf(from, 0)) / 86400);
}

/** «Hoy», «Mañana» o «Sábado 26» */
export function dayLabel(date: string, today: string): string {
  const diff = dayDiff(today, date);
  if (diff === 0) return "Hoy";
  if (diff === 1) return "Mañana";
  return `${DAY_NAMES_FULL[getPanamaDayOfWeek(date)]} ${Number(date.slice(8))}`;
}

/** «Hoy», «Mañana» o «Sáb 26», para etiquetas donde no cabe el día completo */
export function shortDay(date: string, today: string): string {
  const diff = dayDiff(today, date);
  if (diff === 0) return "Hoy";
  if (diff === 1) return "Mañana";
  return `${capital(DAY_NAMES_SHORT[getPanamaDayOfWeek(date)])} ${Number(date.slice(8))}`;
}

/** «hoy», «mañana» o «el sábado 26», para ir dentro de una frase */
export function dayPhrase(date: string, today: string): string {
  const label = dayLabel(date, today).toLowerCase();
  return label === "hoy" || label === "mañana" ? label : `el ${label}`;
}

/** «Sábado 26 de diciembre» */
export function longDate(date: string): string {
  return `${capital(DAY_NAMES_FULL[getPanamaDayOfWeek(date)])} ${Number(date.slice(8))} de ${MONTHS[Number(date.slice(5, 7)) - 1]}`;
}

export type DayOption = { date: string; weekday: string; day: number; label: string };

export const BOOKING_DAYS = 14;

export function nextDays(today: string, count = BOOKING_DAYS): DayOption[] {
  return Array.from({ length: count }, (_, i) => {
    const date = addDaysToDateString(today, i);
    return { date, weekday: i === 0 ? "hoy" : DAY_NAMES_SHORT[getPanamaDayOfWeek(date)], day: Number(date.slice(8)), label: dayLabel(date, today) };
  });
}

/** El nombre del servicio ya dice cuánto dura («Set acústico de 1 hora»): repetirlo al lado sobra. */
export function saysDuration(name: string): boolean {
  return /\d+\s*(?:h\b|horas?\b|min)/i.test(name);
}

/** «45 min», «1 h», «1 h 30 min» */
export function formatDuration(minutes: number): string {
  const [h, m] = [Math.floor(minutes / 60), minutes % 60];
  return [h ? `${h}${NBSP}h` : "", m ? `${m}${NBSP}min` : ""].filter(Boolean).join(" ");
}
