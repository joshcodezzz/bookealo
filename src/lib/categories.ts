/**
 * Categorías de Bookealo.
 *
 * Fuente de verdad: la columna `businesses.category` (ver supabase/migrations). Mientras un
 * negocio no la tenga, se deduce por palabras clave de su nombre y amenidades.
 */
export type BusinessCategory =
  | "talents"
  | "mandaos"
  | "belleza"
  | "bienestar"
  | "hogar"
  | "limpieza"
  | "deportes"
  | "clases"
  | "mascotas";

/** Orden en el que se muestran: primero lo que más se pide para la casa y los planes. */
export const CATEGORY_ORDER: BusinessCategory[] = [
  "talents",
  "mandaos",
  "hogar",
  "limpieza",
  "belleza",
  "bienestar",
  "deportes",
  "clases",
  "mascotas",
];

type CategoryInfo = {
  label: string;
  /** Nombre corto para menús y mosaicos */
  short: string;
  /** Qué es, en una línea */
  blurb: string;
  /** Título de su página, como lo buscaría alguien */
  title: string;
};

export const CATEGORIES: Record<BusinessCategory, CategoryInfo> = {
  talents: {
    label: "Bookealo Talents",
    short: "Talents",
    blurb: "Músicos, fotógrafos, chefs y bartenders para tu evento",
    title: "Músicos, fotógrafos y talento para eventos en Panamá",
  },
  mandaos: {
    label: "Manda'os",
    short: "Manda'os",
    blurb: "Acarreos, armado de muebles y ayuda por horas",
    title: "Acarreos, armado de muebles y ayuda por horas en Panamá",
  },
  hogar: {
    label: "Hogar y Reparaciones",
    short: "Hogar",
    blurb: "Plomería, electricidad y aire acondicionado",
    title: "Plomeros, electricistas y técnicos de aire en Panamá",
  },
  limpieza: {
    label: "Limpieza",
    short: "Limpieza",
    blurb: "Casas, oficinas y entregas después de una mudanza",
    title: "Limpieza de casas y oficinas en Panamá",
  },
  belleza: {
    label: "Belleza y Estilo",
    short: "Belleza",
    blurb: "Barberías, salones y uñas",
    title: "Barberías, salones y uñas en Panamá",
  },
  bienestar: {
    label: "Bienestar y Spa",
    short: "Bienestar",
    blurb: "Masajes, faciales, yoga y pilates",
    title: "Masajes, spas, yoga y pilates en Panamá",
  },
  deportes: {
    label: "Deportes y Espacios",
    short: "Deportes",
    blurb: "Canchas de fútbol y de pádel por hora",
    title: "Canchas de fútbol y pádel por hora en Panamá",
  },
  clases: {
    label: "Clases y Tutorías",
    short: "Clases",
    blurb: "Música, idiomas y refuerzo escolar",
    title: "Clases de música, inglés y tutorías en Panamá",
  },
  mascotas: {
    label: "Mascotas",
    short: "Mascotas",
    blurb: "Baño, corte y paseos",
    title: "Baño, corte y paseo de mascotas en Panamá",
  },
};

/**
 * Color de cada categoría: el del cielo a una hora distinta del día, el mismo del fondo de su foto.
 * `ink` es el texto que se lee encima con contraste suficiente.
 */
export const CATEGORY_TONE: Record<BusinessCategory, { minute: number; field: string; ink: string }> = {
  bienestar: { minute: 360, field: "#c58a86", ink: "#2a1115" },
  limpieza: { minute: 450, field: "#4aa9b8", ink: "#04222a" },
  hogar: { minute: 600, field: "#2f7ab9", ink: "#ffffff" },
  mandaos: { minute: 720, field: "#dfa143", ink: "#2c1a02" },
  clases: { minute: 840, field: "#cbb079", ink: "#2a2008" },
  mascotas: { minute: 960, field: "#dc7c42", ink: "#2b1002" },
  belleza: { minute: 1080, field: "#d85a43", ink: "#2b0803" },
  deportes: { minute: 1170, field: "#4b49ab", ink: "#ffffff" },
  talents: { minute: 1260, field: "#1b2350", ink: "#ffffff" },
};

export function isBusinessCategory(value: unknown): value is BusinessCategory {
  return typeof value === "string" && (CATEGORY_ORDER as string[]).includes(value);
}

// El orden importa: lo más específico primero.
const RULES: { category: BusinessCategory; pattern: RegExp }[] = [
  { category: "mandaos", pattern: /\b(mandad|manda'?os|recado|encargo|mensajer|delivery)/i },
  { category: "talents", pattern: /\b(freelanc|pianist|piano|m[uú]sic|dj|fot[oó]graf|detailing|chef|bartender|animador|talent)/i },
  { category: "clases", pattern: /\b(clases?|tutor|profesor|academ|escuela|curso|idioma|ingl[eé]s)/i },
  { category: "mascotas", pattern: /\b(mascota|pets?|perr|gat[oa]s?|veterinar|grooming|canin)/i },
  { category: "limpieza", pattern: /\b(limpieza|cleaning|lavander|aseo)/i },
  { category: "hogar", pattern: /\b(plomer|electric|carpinter|reparaci|handyman|pintor|cerrajer|hogar|aire acondicionado)/i },
  { category: "belleza", pattern: /\b(barber|hair|sal[oó]n|nails|u[ñn]as|beauty|belleza|est[eé]tica|peluquer|maquillaje|makeup)/i },
  { category: "bienestar", pattern: /\b(spa|masaje|massage|yoga|pilates|wellness|bienestar|meditaci|fisio)/i },
  { category: "deportes", pattern: /\b(soccer|f[uú]tbol|futsal|cancha|p[aá]del|tenis|tennis|sport|deport|gym|gimnasio|fitness|crossfit|club|yacht|yachty|yate|boat|bote|charter)/i },
];

/**
 * Categoría de un negocio: la guardada en la base si existe; si no, por palabras clave.
 * Sin coincidencias cae en "deportes", el origen de Bookealo (canchas por horario).
 */
export function resolveCategory(
  stored: string | null | undefined,
  ...texts: (string | null | undefined)[]
): BusinessCategory {
  if (isBusinessCategory(stored)) return stored;
  const haystack = texts.filter(Boolean).join(" ");
  for (const rule of RULES) {
    if (rule.pattern.test(haystack)) return rule.category;
  }
  return "deportes";
}

/** Alias usado por componentes que solo tienen texto */
export function detectCategory(...texts: (string | null | undefined)[]): BusinessCategory {
  return resolveCategory(null, ...texts);
}

/**
 * Ilustración de respaldo: dentro de algunas categorías hay un dibujo más específico
 * (cancha de fútbol, raqueta, tijeras, velero).
 */
export type ArtKind = BusinessCategory | "futbol" | "padel" | "barberia" | "yate";

export function resolveArtKind(category: BusinessCategory, ...texts: (string | null | undefined)[]): ArtKind {
  const t = texts.filter(Boolean).join(" ");
  if (category === "deportes") {
    if (/\b(yacht|yachty|yate|boat|bote|charter|velero)/i.test(t)) return "yate";
    if (/\b(p[aá]del|tenis|tennis|squash|pickleball)/i.test(t)) return "padel";
    if (/\b(soccer|f[uú]tbol|futsal|cancha)/i.test(t)) return "futbol";
  }
  if (category === "belleza" && /\b(barber)/i.test(t)) return "barberia";
  return category;
}
