import { addDaysToDateString, getPanamaDayOfWeek } from "@/lib/dates";
import { formatMinute, type Moment } from "@/lib/when";

/** Franja del día que pidió la persona, en minutos. `exact` si dijo una hora concreta. */
export type TimeWindow = { from: number; to: number; label: string; exact?: number; ambiguous?: boolean };
export type ParsedTime = { days: string[] | null; dayLabel: string | null; window: TimeWindow | null; soon: boolean; tooFar: boolean; rest: string };

const WEEKDAYS: [RegExp, number, string][] = [
  [/domingo/, 0, "domingo"],
  [/lunes/, 1, "lunes"],
  [/martes/, 2, "martes"],
  [/miercoles/, 3, "miércoles"],
  [/jueves/, 4, "jueves"],
  [/viernes/, 5, "viernes"],
  [/sabado/, 6, "sábado"],
];
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const NUMBERS: Record<string, number> = { una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12 };

const PARTS: [RegExp, Omit<TimeWindow, "label"> & { label: string }][] = [
  [/\b(?:tempran\w+|a primera hora)\b/, { from: 360, to: 570, label: "temprano" }],
  [/\b(?:(?:en|por|de) la|esta|toda la) manana\b/, { from: 360, to: 720, label: "en la mañana" }],
  [/\b(?:al |a )?medio ?dia\b/, { from: 690, to: 840, label: "al mediodía" }],
  [/\b(?:(?:en|por|de) la|esta|toda la) tarde\b|\btardecita\b/, { from: 720, to: 1110, label: "en la tarde" }],
  [/\b(?:al )?atardecer\b/, { from: 1020, to: 1140, label: "al atardecer" }],
  [/\b(?:(?:en|por|de) la|esta) noche\b|\bde noche\b|\bnochecita\b/, { from: 1080, to: 1440, label: "en la noche" }],
];

const HOUR = "(\\d{1,2}|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)(?:(?::|\\.)([0-5]\\d)| y (media|cuarto|quince))?";
const MERIDIEM = "(?:\\s*(a\\.? ?m\\.?|p\\.? ?m\\.?|am|pm|de la manana|de la tarde|de la noche|del dia|h(?:oras|rs)?\\b))?";

function toMinute(hourText: string, minutes: string | undefined, half: string | undefined, suffix: string | undefined, context: string): { minute: number; ambiguous: boolean } | null {
  const hour = NUMBERS[hourText] ?? Number(hourText);
  if (!Number.isFinite(hour) || hour > 23) return null;
  const extra = minutes ? Number(minutes) : half === "media" ? 30 : half ? 15 : 0;
  if (hour > 12) return { minute: hour * 60 + extra, ambiguous: false };
  const tag = (suffix ?? "").replace(/[. ]/g, "");
  const base = hour % 12;
  if (tag === "am" || tag === "delamanana") return { minute: base * 60 + extra, ambiguous: false };
  if (tag === "pm" || tag === "delatarde" || tag === "delanoche") return { minute: (base + 12) * 60 + extra, ambiguous: false };
  if (/\b(?:tarde|noche)\b/.test(context)) return { minute: (base + 12) * 60 + extra, ambiguous: false };
  if (/(?:en|por|de) la manana|temprano/.test(context)) return { minute: base * 60 + extra, ambiguous: false };
  // Sin «a. m.» ni «p. m.»: de 7 a 11 se entiende mañana y el resto tarde. La búsqueda lo revisa con los horarios.
  const pm = hour === 12 || hour < 7;
  return { minute: (pm ? base + 12 : base) * 60 + extra, ambiguous: hour !== 12 };
}

/** Saca de una frase normalizada el día y la hora, y devuelve lo que queda sin ellos. */
export function parseTime(input: string, now: Moment): ParsedTime {
  let rest = ` ${input} `;
  let days = null as string[] | null;
  let dayLabel = null as string | null;
  let window = null as TimeWindow | null;
  let soon = false;
  let tooFar = false;
  const today = now.date;
  const take = (pattern: RegExp): RegExpExecArray | null => {
    const match = pattern.exec(rest);
    if (match) rest = `${rest.slice(0, match.index)} ${rest.slice(match.index + match[0].length)}`;
    return match;
  };
  const setDay = (list: string[], label: string) => {
    if (days) return;
    const limit = addDaysToDateString(today, 13);
    const inside = list.filter((d) => d >= today && d <= limit);
    if (inside.length) [days, dayLabel] = [inside, label];
    else tooFar = true;
  };

  // ── Hora ──
  const context = rest;
  let m: RegExpExecArray | null;
  const range = new RegExp(`\\b(?:entre|de|desde)(?: las?)? ${HOUR}${MERIDIEM} (?:y|a|hasta)(?: las?)? ${HOUR}${MERIDIEM}(?!\\s*(?:dolares|personas|usd|\\$))`);
  if ((m = range.exec(rest)) && !/\$|dolar|usd|personas/.test(rest.slice(Math.max(0, m.index - 2), m.index + m[0].length + 9))) {
    const b = toMinute(m[5], m[6], m[7], m[8], context);
    const a = toMinute(m[1], m[2], m[3], m[4] ?? m[8], context);
    if (a && b) {
      if (b.minute <= a.minute && b.minute + 720 <= 1440) b.minute += 720;
      if (a.minute + 720 < b.minute && a.ambiguous) a.minute += 720;
      if (b.minute > a.minute) {
        window = { from: a.minute, to: b.minute, label: `entre ${formatMinute(a.minute)} y ${formatMinute(b.minute)}` };
        take(range);
      }
    }
  }
  if (!window) {
    const edge = new RegExp(`\\b(despues de|a partir de|desde|luego de|pasad[ao]s?|antes de|hasta)(?: las| la) ${HOUR}${MERIDIEM}`);
    if ((m = edge.exec(rest))) {
      const at = toMinute(m[2], m[3], m[4], m[5], context);
      if (at) {
        const before = /antes|hasta/.test(m[1]);
        window = before
          ? { from: 0, to: at.minute, label: `antes de las ${formatMinute(at.minute)}`, ambiguous: at.ambiguous }
          : { from: at.minute, to: 1440, label: `desde las ${formatMinute(at.minute)}`, ambiguous: at.ambiguous };
        take(edge);
      }
    }
  }
  if (!window) {
    const forms = [
      new RegExp(`\\b(?:(?:como|tipo|casi) )?a las? ${HOUR}${MERIDIEM}`),
      new RegExp(`\\b(?:tipo|como)(?: las?)? ${HOUR}${MERIDIEM}(?! personas)`),
      new RegExp(`\\b${HOUR}\\s*(a\\.? ?m\\b\\.?|p\\.? ?m\\b\\.?|de la manana|de la tarde|de la noche)`),
      /\b(\d{1,2}):([0-5]\d)()()\b/,
    ];
    for (const form of forms) {
      if (!(m = form.exec(rest))) continue;
      const at = toMinute(m[1], m[2], m[3], m[4], context);
      if (!at) continue;
      window = { from: at.minute, to: at.minute + 60, exact: at.minute, label: `${at.minute >= 60 && at.minute < 120 ? "a la" : at.minute >= 780 && at.minute < 840 ? "a la" : "a las"} ${formatMinute(at.minute)}`, ambiguous: at.ambiguous };
      take(form);
      break;
    }
  }

  // ── Día ──
  if (take(/\bpasado manana\b/)) setDay([addDaysToDateString(today, 2)], "pasado mañana");
  const part = PARTS.find(([pattern]) => pattern.test(rest));
  if (part) {
    const match = take(part[0]);
    if (!window) window = { ...part[1] };
    // «esta noche», «esta tarde» también dicen el día.
    if (match && /\besta\b/.test(match[0])) setDay([today], "hoy");
  }
  if (!days && take(/\b(?:para )?hoy(?: mismo)?\b/)) setDay([today], "hoy");
  if (take(/\b(?:ahora(?: mismo)?|ahorita|ya mismo|lo antes posible|cuanto antes|urgentes?|de emergencia|emergencia)\b/)) {
    soon = true;
    if (!days) setDay([today, addDaysToDateString(today, 1)], "lo antes posible");
  }
  if (!days && take(/\b(?:para (?:el dia de )?)?manana\b/)) setDay([addDaysToDateString(today, 1)], "mañana");
  if (!days && (m = take(/\b(?:este |el |proximo )?(?:fin(?:es)? de semana|finde)\b/))) {
    const dow = getPanamaDayOfWeek(today);
    const toSaturday = dow === 0 ? 0 : 6 - dow;
    setDay(dow === 0 ? [today] : [addDaysToDateString(today, toSaturday), addDaysToDateString(today, toSaturday + 1)], "el fin de semana");
  }
  if (!days && take(/\bentre semana\b/)) {
    setDay(Array.from({ length: 9 }, (_, i) => addDaysToDateString(today, i)).filter((d) => ![0, 6].includes(getPanamaDayOfWeek(d))), "entre semana");
  }
  if (!days && take(/\b(?:la )?(?:proxima|otra|siguiente) semana\b|\bla semana que viene\b/)) {
    const toMonday = ((8 - getPanamaDayOfWeek(today)) % 7) || 7;
    setDay(Array.from({ length: 7 }, (_, i) => addDaysToDateString(today, toMonday + i)), "la próxima semana");
  }
  if (!days && (m = take(/\ben (\d{1,2}|dos|tres|cuatro|cinco|seis|siete) dias\b/))) {
    const n = NUMBERS[m[1]] ?? Number(m[1]);
    setDay([addDaysToDateString(today, n)], `en ${n} días`);
  }
  if (!days) {
    m = take(new RegExp(`\\b(?:el |para el |dia )?(\\d{1,2}) de (${MONTHS.join("|")})\\b`)) ?? take(/\b(?:el dia|el|dia|para el) (\d{1,2})\b(?!\s*(?:%|dolares|personas|horas|minutos|min|h\b|am\b|pm\b|:))/);
    if (m) {
      const day = Number(m[1]);
      const month = m[2] ? MONTHS.indexOf(m[2]) + 1 : null;
      const found = Array.from({ length: 60 }, (_, i) => addDaysToDateString(today, i)).find((d) => Number(d.slice(8)) === day && (!month || Number(d.slice(5, 7)) === month));
      if (found) setDay([found], `el ${day}${m[2] ? ` de ${m[2]}` : ""}`);
      else tooFar = true;
    }
  }
  if (!days) {
    for (const [pattern, dow, name] of WEEKDAYS) {
      const next = take(new RegExp(`\\b(?:el |los |este |para el )?(proximo )?(?:${pattern.source})s?(?: que viene| proximo)?\\b`));
      if (!next) continue;
      const ahead = (dow - getPanamaDayOfWeek(today) + 7) % 7;
      const offset = ahead === 0 && /proximo|que viene/.test(next[0]) ? 7 : ahead;
      setDay([addDaysToDateString(today, offset)], offset === 0 ? "hoy" : `el ${name}`);
      break;
    }
  }
  // «en la noche» sin día se queda sin día: valen todos.
  return { days, dayLabel, window, soon, tooFar, rest: rest.replace(/\s+/g, " ").trim() };
}
