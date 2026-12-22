import type { CatalogBusiness, CatalogService } from "@/lib/catalog-types";
import { CATEGORIES, type BusinessCategory } from "@/lib/categories";
import { formatUSD } from "@/lib/currency";
import { addDaysToDateString } from "@/lib/dates";
import { CONCEPTS, HINTS, STOPWORDS, VOCABULARY, type Concept } from "@/lib/search/concepts";
import { editDistance, normalizeText, soundKey, words } from "@/lib/search/text";
import { parseTime, type TimeWindow } from "@/lib/search/time";
import { findZone, zoneDistance } from "@/lib/search/zones";
import { compareSlots, nextSlots, slotsOn, type BusyIndex, type Slot } from "@/lib/slots";
import { BOOKING_DAYS, dayPhrase, formatMinute, type Moment } from "@/lib/when";

/**
 * El buscador de Bookealo. Corre completo en el navegador: entiende la frase, la cruza con los
 * servicios y devuelve turnos que de verdad están libres. La IA solo entra cuando esto no alcanza
 * (`needsHelp`), y lo que responde pasa por las mismas reglas.
 */
export type ChipKey = "what" | "zone" | "day" | "time" | "price";

export type Intent = {
  /** La frase tal como se escribió */
  query: string;
  concepts: Concept[];
  category: BusinessCategory | null;
  /** Negocios nombrados en la frase */
  names: string[];
  zone: string | null;
  /** Zona de Panamá reconocida donde todavía no hay nadie */
  emptyZone: string | null;
  days: string[] | null;
  dayLabel: string | null;
  window: TimeWindow | null;
  soon: boolean;
  tooFar: boolean;
  minPrice: number | null;
  maxPrice: number | null;
  cheap: boolean;
  /** Palabras con contenido, para afinar entre servicios parecidos */
  tokens: string[];
  /** Palabras que no se reconocieron */
  unknown: string[];
  /** La palabra final se completó mientras se escribía */
  completed: boolean;
  /** Servicios elegidos por la IA, del mejor al peor */
  picks: string[] | null;
};

const GENERIC_NAMES = new Set(
  "barberia estudio taller academia cancha canchas padel spa sala casa peluqueria tutorias paseos pickup limpieza clima manos fotografia duo club salon centro servicios negocio panama norte listas"
    .split(" "),
);
/** Zonas conocidas sin negocios todavía: se reconocen para decirlo en vez de fingir que no se entendió. */
const OTHER_ZONES = ["Arraiján", "La Chorrera", "San Miguelito", "Tocumen", "Pedregal", "Brisas del Golf", "Las Cumbres", "Amador", "Paitilla", "Vía España", "Río Abajo", "Parque Lefevre", "Betania", "Villa Zaita", "Milla 8", "Coronado", "Colón", "David", "Boquete", "Chitré", "Santiago", "Penonomé", "Vacamonte", "Versalles", "Costa Sur", "Altos de Panamá", "Ricardo J. Alfaro"];

const vocabularySet = new Set(VOCABULARY);
const vocabularyBySound = new Map(VOCABULARY.map((word) => [soundKey(word), word]));

function correct(token: string, extra: Set<string>): string {
  if (token.length < 4 || /\d|~/.test(token) || vocabularySet.has(token) || STOPWORDS.has(token) || extra.has(token)) return token;
  if (CONCEPTS.some((c) => !c.broad && c.say.test(token))) return token;
  const bySound = vocabularyBySound.get(soundKey(token));
  if (bySound) return bySound;
  // Las palabras cortas se parecen demasiado entre sí («bola» y «boda»): solo se corrigen por sonido.
  if (token.length < 5) return token;
  const limit = token.length >= 8 ? 2 : 1;
  let best = token;
  let distance = limit + 1;
  for (const word of [...VOCABULARY, ...extra]) {
    if (word.length < 4 || word[0] !== token[0]) continue;
    const d = editDistance(token, word, limit);
    if (d < distance) [best, distance] = [word, d];
  }
  return best;
}

function findConcepts(text: string): Concept[] {
  const found: { concept: Concept; from: number; to: number }[] = [];
  for (const concept of CONCEPTS) {
    const match = concept.say.exec(text);
    if (!match) continue;
    const [from, to] = [match.index, match.index + match[0].length];
    // «Cargar un piano» es un acarreo, no una clase: lo que ya explicó otra necesidad no cuenta dos veces.
    if (!found.some((f) => from >= f.from && to <= f.to && to - from < f.to - f.from)) found.push({ concept, from, to });
  }
  const specific = found.filter((c) => !c.concept.broad);
  // «Fotógrafo para una boda»: lo específico manda y lo general solo da contexto.
  return (specific.length ? specific : found).map((c) => c.concept);
}

function parsePrice(text: string): { min: number | null; max: number | null; cheap: boolean; rest: string } {
  let rest = text;
  let min: number | null = null;
  let max: number | null = null;
  const take = (pattern: RegExp) => {
    const match = pattern.exec(rest);
    if (match) rest = `${rest.slice(0, match.index)} ${rest.slice(match.index + match[0].length)}`;
    return match;
  };
  const between = take(/\b(?:entre|de) (?:\$|usd|b\/\.?)?\s*(\d{1,4}) (?:y|a) (?:\$|usd|b\/\.?)?\s*(\d{1,4})\s*(?:dolares|usd|balboas|\$)/) ?? take(/\b(?:entre|de) \$\s*(\d{1,4}) (?:y|a) \$?\s*(\d{1,4})/);
  if (between) [min, max] = [Number(between[1]), Number(between[2])];
  else {
    const cap =
      take(/\b(?:menos de|hasta|maximo(?: de)?|max|por debajo de|bajo|no mas de|que no pase de)\s*(?:los )?(?:usd|\$|b\/\.?)?\s*(\d{1,4})(?!\s*(?:a\.? ?m|p\.? ?m|am\b|pm\b|:|de la|personas|minutos|min\b|horas))\s*(?:dolares|usd|balboas|palos)?/) ??
      take(/(?:por |con |tengo )?(?:\$|usd|b\/\.?)\s*(\d{1,4})/) ??
      take(/\b(?:por |con |tengo )?(\d{1,4})\s*(?:dolares|usd|balboas|palos)\b/);
    if (cap) max = Number(cap[1]);
  }
  const cheap = Boolean(take(/\b(?:barat\w+|economic\w+|que no sea caro|no muy caro|buen precio|mas baratos?|low cost|accesible)\b/));
  return { min, max, cheap, rest: rest.replace(/\s+/g, " ").trim() };
}

function uniqueZones(businesses: CatalogBusiness[]): string[] {
  return [...new Set(businesses.flatMap((b) => (b.zone ? [b.zone] : [])))];
}

export function understand(query: string, businesses: CatalogBusiness[], now: Moment, drop: ReadonlySet<ChipKey> = new Set()): Intent {
  const flagged = query.slice(0, 200).replace(/u[ñÑ](as?)(?![a-záéíóú])/gi, "un$1~").replace(/una~/g, "unas~");
  const price = parsePrice(normalizeText(flagged));
  const time = parseTime(price.rest, now);
  let text = time.rest;

  const zone = findZone(text, uniqueZones(businesses));
  const other = zone ? null : findZone(text, OTHER_ZONES);
  const zoneText = zone?.text ?? other?.text;
  if (zoneText) text = text.replace(new RegExp(`(?:\\b(?:en|por|cerca de|para|de|desde|hasta) )?(?:el |la )?${zoneText}`), " ").replace(/\s+/g, " ").trim();

  const nameWords = new Map<string, string[]>();
  for (const business of businesses) {
    for (const word of words(business.name)) {
      if (word.length < 4 || GENERIC_NAMES.has(word)) continue;
      nameWords.set(word, [...(nameWords.get(word) ?? []), business.id]);
    }
  }
  const nameSet = new Set(nameWords.keys());
  const corrected = text.split(" ").map((token) => correct(token.replace(/[^a-z0-9~/']/g, ""), nameSet)).filter(Boolean);
  let fixed = corrected.join(" ");

  let concepts = findConcepts(fixed);
  const names = [...new Set(corrected.flatMap((token) => nameWords.get(token) ?? []))];
  let completed = false;
  if (!concepts.length && !names.length) {
    // Todavía escribiendo: «limp» ya puede mostrar limpieza.
    const last = corrected.at(-1) ?? "";
    if (last.length >= 3 && !STOPWORDS.has(last)) {
      for (const word of VOCABULARY) {
        if (!word.startsWith(last) || word === last) continue;
        const attempt = [...corrected.slice(0, -1), word].join(" ");
        const found = findConcepts(attempt);
        if (found.length) {
          [concepts, fixed, completed] = [found, attempt, true];
          break;
        }
      }
    }
  }

  const tokens = fixed.split(" ").filter((t) => (t.length >= 3 || /^\d$/.test(t)) && !STOPWORDS.has(t));
  const unknown = tokens.filter((t) => t.length >= 3 && !vocabularySet.has(t) && !nameSet.has(t) && !CONCEPTS.some((c) => c.say.test(t)));
  const intent: Intent = {
    query,
    concepts,
    category: concepts[0]?.category ?? null,
    names,
    zone: zone?.zone ?? null,
    emptyZone: other?.zone ?? null,
    days: time.days,
    dayLabel: time.dayLabel,
    window: time.window,
    soon: time.soon,
    tooFar: time.tooFar,
    minPrice: price.min,
    maxPrice: price.max,
    cheap: price.cheap,
    tokens: [...tokens, ...HINTS.filter(([pattern]) => pattern.test(fixed)).map(([, word]) => word)],
    unknown,
    completed,
    picks: null,
  };
  return withoutChips(intent, drop);
}

/** Quita de lo entendido lo que la persona descartó tocando su etiqueta. */
export function withoutChips(intent: Intent, drop: ReadonlySet<ChipKey>): Intent {
  if (!drop.size) return intent;
  return {
    ...intent,
    ...(drop.has("what") ? { concepts: [], category: null, names: [], tokens: [], unknown: [], picks: null } : {}),
    ...(drop.has("zone") ? { zone: null, emptyZone: null } : {}),
    ...(drop.has("day") ? { days: null, dayLabel: null, soon: false, tooFar: false } : {}),
    ...(drop.has("time") ? { window: null } : {}),
    ...(drop.has("price") ? { minPrice: null, maxPrice: null, cheap: false } : {}),
  };
}

export function hasFilters(intent: Intent): boolean {
  return Boolean(intent.zone || intent.emptyZone || intent.days || intent.window || intent.maxPrice !== null || intent.minPrice !== null || intent.cheap || intent.soon);
}

/**
 * true cuando conviene preguntarle a la IA: no se reconoció qué servicio quiere, o quedaron varias
 * palabras sin explicar alrededor de algo muy general.
 */
export function needsHelp(intent: Intent): boolean {
  if (intent.picks || intent.names.length) return false;
  const content = intent.tokens.filter((t) => t.length >= 3).length;
  if (!intent.concepts.length) return content >= 1 && intent.query.trim().length >= 5;
  if (intent.concepts.some((c) => !c.broad)) return !intent.completed && intent.unknown.length >= 4;
  return intent.unknown.length >= 1 || content >= 5;
}

export type Hit = {
  business: CatalogBusiness;
  service: CatalogService;
  slots: Slot[];
  /** Cumple el día y la hora que se pidieron */
  onTime: boolean;
  /** 0 = la zona pedida (o no se pidió ninguna) */
  far: number;
};

export type SearchResult = {
  hits: Hit[];
  /** Frases cortas que explican por qué el resultado no es exactamente lo que se pidió */
  notes: string[];
  /** Hora que se terminó usando si la frase era ambigua (8 → 8:00 p. m.) */
  window: TimeWindow | null;
  /** Se reconoció el servicio, pero nadie lo ofrece todavía */
  missing: string | null;
};

type ServiceText = { name: string; words: string[] };
const serviceTexts = new WeakMap<CatalogService, ServiceText>();
function textOf(service: CatalogService): ServiceText {
  let text = serviceTexts.get(service);
  if (!text) {
    text = { name: normalizeText(service.name), words: words(service.name) };
    serviceTexts.set(service, text);
  }
  return text;
}

/** «profunda» y «profundo», «perros» y «perro»: misma raíz. */
function sameWord(a: string, b: string): boolean {
  if (a === b) return true;
  const size = Math.min(a.length, b.length);
  return size >= 4 && Math.abs(a.length - b.length) <= 2 && a.slice(0, Math.max(4, size - 1)) === b.slice(0, Math.max(4, size - 1));
}

function relevance(intent: Intent, business: CatalogBusiness, service: CatalogService): number {
  if (intent.picks) {
    const index = intent.picks.indexOf(service.id);
    return index < 0 ? 0 : 60 - index * 3;
  }
  const { name, words: nameWords } = textOf(service);
  const inName = intent.tokens.filter((t) => nameWords.some((w) => sameWord(t, w)));
  const extras = words(business.amenities.join(" "));
  const inExtras = intent.tokens.filter((t) => t.length >= 4 && !inName.includes(t) && extras.some((w) => sameWord(t, w)));
  const overlap = inName.length + inExtras.length * 0.5;
  let score = 0;
  if (intent.names.includes(business.id)) score += 40;
  if (intent.concepts.length) {
    let best = 0;
    let matched = 0;
    intent.concepts.forEach((concept, index) => {
      if (concept.category !== business.category) return;
      if (concept.broad) best = Math.max(best, 5);
      else if (concept.is?.test(name)) {
        best = Math.max(best, 12 - Math.min(index, 3) * 2);
        matched += 1;
      } else if (concept.also?.test(name)) best = Math.max(best, 8);
    });
    if (!best && !score) return 0;
    // «Corte y barba» gana cuando se piden las dos cosas.
    score += best + Math.max(0, matched - 1) * 3;
  } else if (!intent.names.length) {
    if (intent.tokens.length) {
      const hay = `${name} ${normalizeText([business.name, CATEGORIES[business.category].label, ...business.amenities].join(" "))}`;
      const found = intent.tokens.filter((t) => t.length >= 4 && hay.includes(t)).length;
      if (!found) return 0;
      score += found * 3;
    } else if (hasFilters(intent)) score += 1;
    else return 0;
  }
  return score + overlap * 2;
}

function inWindow(slot: Slot, window: TimeWindow | null): boolean {
  if (!window) return true;
  const from = window.exact !== undefined ? window.exact - 15 : window.from;
  return slot.minute >= from && slot.minute < window.to;
}

function shifted(window: TimeWindow): TimeWindow | null {
  if (!window.ambiguous) return null;
  const base = window.exact ?? (window.from > 0 ? window.from : window.to);
  const delta = base < 720 ? 720 : -720;
  const move = (minute: number) => (minute === 0 || minute === 1440 ? minute : minute + delta);
  const label = window.label.replace(/\d{1,2}:\d{2}.*$/, formatMinute(base + delta));
  return { ...window, from: move(window.from), to: move(window.to), label, ...(window.exact !== undefined ? { exact: window.exact + delta, to: window.exact + delta + 60 } : {}) };
}

const PER_BUSINESS = 3;
const MAX_HITS = 24;

export function search(intent: Intent, businesses: CatalogBusiness[], busy: BusyIndex, nowSeconds: number, now: Moment): SearchResult {
  const notes: string[] = [];
  const bookable = businesses.filter((b) => b.services.length > 0);
  const scored = bookable.flatMap((business) =>
    business.services.map((service) => ({ business, service, score: relevance(intent, business, service) })).filter((entry) => entry.score > 0),
  );

  let missing: string | null = null;
  let pool = scored;
  if (!pool.length && intent.concepts.length && !intent.picks) {
    // Se entendió qué quiere, pero nadie lo ofrece: se dice, y se muestra lo más parecido.
    missing = intent.concepts[0].label;
    pool = bookable.filter((b) => b.category === intent.category).flatMap((business) => business.services.map((service) => ({ business, service, score: 1 })));
  }

  if (intent.minPrice !== null || intent.maxPrice !== null) {
    const fits = pool.filter(({ service }) => (intent.maxPrice === null || service.price <= intent.maxPrice) && (intent.minPrice === null || service.price >= intent.minPrice));
    if (fits.length || !pool.length) pool = fits;
    else {
      notes.push(`No hay nada por ${formatUSD(intent.maxPrice)} o menos. Esto es lo más económico.`);
      pool = [...pool].sort((a, b) => a.service.price - b.service.price).slice(0, 4);
    }
  }

  let far: (business: CatalogBusiness) => number = () => 0;
  if (intent.zone) {
    const zone = intent.zone;
    const here = pool.filter(({ business }) => zoneDistance(zone, business.zone) === 0);
    if (here.length) pool = here;
    else if (pool.length) {
      notes.push(`En ${zone} todavía no hay nadie que lo ofrezca. Estos quedan más cerca.`);
      far = (business) => zoneDistance(zone, business.zone);
    }
  } else if (intent.emptyZone && pool.length) {
    notes.push(`Todavía no hay nadie en ${intent.emptyZone}. Pregunta si llegan hasta allá.`);
  }

  if (intent.tooFar) notes.push(`Se puede reservar con hasta ${BOOKING_DAYS} días de anticipación. Estas son las próximas horas libres.`);

  const allDays = Array.from({ length: BOOKING_DAYS }, (_, i) => addDaysToDateString(now.date, i));
  const days = intent.days ?? allDays;
  const matching = (service: CatalogService, window: TimeWindow | null): Slot[] => {
    const found: Slot[] = [];
    for (const day of days) {
      for (const slot of slotsOn(service, day, busy, nowSeconds)) if (inWindow(slot, window)) found.push(slot);
      if (found.length >= 3 && !(window?.exact !== undefined && intent.days)) break;
    }
    if (window?.exact !== undefined) found.sort((a, b) => (a.date === b.date ? Math.abs(a.minute - window.exact!) - Math.abs(b.minute - window.exact!) : compareSlots(a, b)));
    return found.slice(0, 3);
  };

  // «A las 8» puede ser de la mañana o de la noche: se queda la que de verdad tenga turnos.
  let window = intent.window;
  const alternative = window ? shifted(window) : null;
  if (window && alternative) {
    const count = (w: TimeWindow) => pool.filter(({ service }) => matching(service, w).length > 0).length;
    const [asSaid, other] = [count(window), count(alternative)];
    // Si ninguna tiene, la que quede más cerca de una hora en la que sí atienden.
    const distance = (w: TimeWindow) => {
      const target = w.exact ?? (w.from || w.to);
      const minutes = pool.flatMap(({ service }) => days.slice(0, 7).flatMap((day) => slotsOn(service, day, busy, nowSeconds).map((s) => Math.abs(s.minute - target))));
      return minutes.length ? Math.min(...minutes) : Number.POSITIVE_INFINITY;
    };
    if ((asSaid === 0 && other > 0) || (asSaid === 0 && other === 0 && distance(alternative) < distance(window))) window = alternative;
  }

  const wantsTime = Boolean(intent.days || window);
  let hits = pool.map(({ business, service, score }) => {
    const slots = matching(service, window);
    return { business, service, score, slots, onTime: slots.length > 0, far: far(business) };
  });

  if (wantsTime && hits.length && !hits.some((h) => h.onTime)) {
    const asked = [intent.days?.length === 1 ? dayPhrase(intent.days[0], now.date) : intent.dayLabel, window?.label].filter(Boolean).join(" ");
    notes.push(`${asked.charAt(0).toUpperCase()}${asked.slice(1)} no queda ninguna hora libre. Lo más cerca es esto.`);
  }
  hits = hits.map((hit) => {
    if (hit.onTime) return hit;
    // Lo más cerca de lo que se pidió: primero el mismo día, y si no, lo que siga.
    const target = window ? (window.exact ?? Math.max(window.from, Math.min(window.to, 720))) : 0;
    const sameDay = days.length <= 3 ? days.flatMap((day) => slotsOn(hit.service, day, busy, nowSeconds)) : [];
    const slots = sameDay.length
      ? sameDay.sort((a, b) => Math.abs(a.minute - target) - Math.abs(b.minute - target)).slice(0, 3).sort(compareSlots)
      : nextSlots(hit.service, { date: days[0], minute: 0 }, busy, nowSeconds, 3);
    return { ...hit, slots };
  });

  // Con una hora dicha, gana quien quede más cerca de ella.
  const goal = window?.exact ?? null;
  const gap = (h: (typeof hits)[number]) => (goal === null || !h.slots.length ? 0 : Math.min(240, ...h.slots.map((s) => Math.abs(s.minute - goal) + (days.includes(s.date) ? 0 : 240))) / 60);
  const rank = (h: (typeof hits)[number]) => h.score - h.far * 1.5 + (h.onTime && wantsTime ? 8 : 0) - gap(h) * 1.5 + (h.slots.length ? 0 : -20);
  hits.sort((a, b) => {
    if (intent.cheap && a.service.price !== b.service.price && Math.abs(rank(a) - rank(b)) < 9) return a.service.price - b.service.price;
    return (
      rank(b) - rank(a) ||
      (a.slots[0] && b.slots[0] ? compareSlots(a.slots[0], b.slots[0]) : 0) ||
      b.business.recent - a.business.recent ||
      a.service.price - b.service.price
    );
  });

  const perBusiness = new Map<string, number>();
  const limited = hits.filter((hit) => {
    const seen = perBusiness.get(hit.business.id) ?? 0;
    perBusiness.set(hit.business.id, seen + 1);
    return seen < PER_BUSINESS;
  });
  return { hits: limited.slice(0, missing ? 6 : MAX_HITS).map(({ business, service, slots, onTime, far: distance }) => ({ business, service, slots, onTime, far: distance })), notes, window, missing };
}

/** Lo que la IA entendió, ya validado por el servidor. */
export type Reading = {
  picks: string[];
  category: BusinessCategory | null;
  days: string[] | null;
  window: TimeWindow | null;
  zone: string | null;
  maxPrice: number | null;
};

/** Suma la lectura de la IA. Lo que la persona dijo con todas sus letras no se toca. */
export function withReading(intent: Intent, reading: Reading | null): Intent {
  if (!reading) return intent;
  return {
    ...intent,
    // Si la IA no encontró nada que sirva, queda lo que entendió el motor local.
    picks: reading.picks.length ? reading.picks : null,
    category: reading.picks.length ? reading.category : intent.category,
    days: intent.days ?? reading.days,
    dayLabel: intent.dayLabel ?? (reading.days?.length === 1 ? reading.days[0] : null),
    window: intent.window ?? reading.window,
    zone: intent.zone ?? (intent.emptyZone ? null : reading.zone),
    maxPrice: intent.maxPrice ?? reading.maxPrice,
  };
}

export type Chip = { key: ChipKey; label: string };

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Lo que se entendió, en etiquetas que se pueden quitar. */
export function chipsFor(intent: Intent, window: TimeWindow | null, businesses: CatalogBusiness[], today?: string): Chip[] {
  const chips: Chip[] = [];
  if (intent.picks?.length) {
    if (intent.category) chips.push({ key: "what", label: CATEGORIES[intent.category].label });
  } else if (intent.names.length) chips.push({ key: "what", label: businesses.find((b) => b.id === intent.names[0])?.name ?? "Negocio" });
  else if (intent.concepts.length) chips.push({ key: "what", label: intent.concepts[0].label });
  if (intent.dayLabel) {
    const spoken = /^\d{4}-/.test(intent.dayLabel) && today ? dayPhrase(intent.dayLabel, today) : intent.dayLabel;
    chips.push({ key: "day", label: capital(spoken) });
  }
  if (window) chips.push({ key: "time", label: capital(window.label) });
  if (intent.zone ?? intent.emptyZone) chips.push({ key: "zone", label: (intent.zone ?? intent.emptyZone)! });
  if (intent.maxPrice !== null) chips.push({ key: "price", label: intent.minPrice !== null ? `De ${formatUSD(intent.minPrice)} a ${formatUSD(intent.maxPrice)}` : `Hasta ${formatUSD(intent.maxPrice)}` });
  else if (intent.cheap) chips.push({ key: "price", label: "Más económicos primero" });
  return chips;
}
