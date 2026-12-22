/**
 * Respuestas en Markdown para agentes (negociación por `Accept: text/markdown`, ver acceptmarkdown.com).
 *
 * El proxy decide con `classifyMarkdownPath` y `prefersMarkdown` si una petición recibe Markdown; la ruta
 * `/api/agent/markdown` arma el texto con estas funciones. Aquí no hay acceso a datos: todo es puro y
 * se prueba en `src/lib/__tests__/agent-markdown.test.ts`.
 *
 * Nunca se incluyen datos de clientes: solo lo que ya es público en la página de cada negocio.
 */

import { CATEGORIES, CATEGORY_ORDER, isBusinessCategory, type BusinessCategory } from "@/lib/categories";
import { FAQ } from "@/lib/faq";
import { PRO_PRICE_USD } from "@/lib/plans";
import { FEATURED_PRICE_USD, FEATURED_DAYS } from "@/lib/featured";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL, absoluteUrl } from "@/lib/site";

export const MARKDOWN_CONTENT_TYPE = "text/markdown; charset=utf-8";

/** Cabecera interna con la ruta que pidió el agente (la pone el proxy al reescribir). */
export const MARKDOWN_PATH_HEADER = "x-bookealo-md-path";

// ---------------------------------------------------------------------------------------------
// Negociación

type MediaRange = { type: string; q: number };

function parseAccept(header: string): MediaRange[] {
  return header
    .split(",")
    .map((part) => {
      const [rawType, ...params] = part.trim().split(";");
      let q = 1;
      for (const param of params) {
        const [key, value] = param.trim().split("=");
        if (key?.trim().toLowerCase() === "q") {
          const parsed = Number.parseFloat(value ?? "");
          q = Number.isFinite(parsed) ? Math.min(Math.max(parsed, 0), 1) : 0;
        }
      }
      return { type: (rawType ?? "").trim().toLowerCase(), q };
    })
    .filter((range) => range.type.length > 0);
}

function qualityFor(ranges: MediaRange[], type: string): number {
  const [major] = type.split("/");
  const exact = ranges.find((r) => r.type === type);
  if (exact) return exact.q;
  const partial = ranges.find((r) => r.type === `${major}/*`);
  if (partial) return partial.q;
  const any = ranges.find((r) => r.type === "*/*");
  return any ? any.q : 0;
}

/**
 * true si el cliente pide Markdown de forma explícita y no prefiere HTML por encima.
 * Un navegador (`text/html,...,*\/*`) nunca recibe Markdown: tiene que nombrar text/markdown.
 */
export function prefersMarkdown(accept: string | null | undefined): boolean {
  if (!accept) return false;
  const ranges = parseAccept(accept);
  const markdown = ranges.find((r) => r.type === "text/markdown" || r.type === "text/x-markdown");
  if (!markdown || markdown.q <= 0) return false;
  return markdown.q >= qualityFor(ranges, "text/html");
}

// ---------------------------------------------------------------------------------------------
// Rutas

/** Páginas públicas con versión en Markdown. */
export const MARKDOWN_PAGES = ["/", "/acerca", "/contacto", "/privacidad", "/terminos", "/publicar"] as const;
export type MarkdownPage = (typeof MARKDOWN_PAGES)[number];

/** Alias en inglés que muestran la misma página (reescrituras en next.config.ts). */
export const PAGE_ALIASES: Record<string, MarkdownPage> = {
  "/about": "/acerca",
  "/contact": "/contacto",
  "/privacy": "/privacidad",
  "/terms": "/terminos",
};

/** Rutas de la app que solo existen en HTML (sesión, paneles, pagos): se sirven normal. */
const HTML_ONLY_PREFIXES = [
  "/login",
  "/registro",
  "/mis-reservas",
  "/perfil",
  "/panel",
  "/admin",
  "/mensajes",
  "/pago-demo",
  "/buscar",
  "/reserva",
  "/api",
  "/_next",
  "/llms.txt",
  "/sitemap.xml",
  "/robots.txt",
  "/opengraph-image",
  "/manifest.webmanifest",
  "/icon",
  "/icons",
  "/apple-icon",
  "/renders",
  "/sky",
  "/favicon.ico",
  "/.well-known",
];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type MarkdownRoute =
  | { kind: "page"; page: MarkdownPage }
  | { kind: "business"; id: string }
  | { kind: "category"; category: BusinessCategory }
  | { kind: "html" }
  | { kind: "not-found" };

function isPathOrChild(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(`${base}/`);
}

/** Qué responder a una petición que pidió Markdown. */
export function classifyMarkdownPath(rawPathname: string): MarkdownRoute {
  const pathname = rawPathname.length > 1 ? rawPathname.replace(/\/+$/, "") : rawPathname;
  if ((MARKDOWN_PAGES as readonly string[]).includes(pathname)) {
    return { kind: "page", page: pathname as MarkdownPage };
  }
  if (PAGE_ALIASES[pathname]) return { kind: "page", page: PAGE_ALIASES[pathname] };

  const business = /^\/negocios\/([^/]+)$/.exec(pathname);
  if (business) {
    return UUID.test(business[1]) ? { kind: "business", id: business[1].toLowerCase() } : { kind: "not-found" };
  }

  const category = /^\/categoria\/([^/]+)$/.exec(pathname);
  if (category) return isBusinessCategory(category[1]) ? { kind: "category", category: category[1] } : { kind: "not-found" };

  if (HTML_ONLY_PREFIXES.some((prefix) => isPathOrChild(pathname, prefix))) return { kind: "html" };
  return { kind: "not-found" };
}

/** Páginas cuya respuesta HTML depende de Accept (llevan `Vary: Accept`). */
export function variesOnAccept(pathname: string): boolean {
  const route = classifyMarkdownPath(pathname);
  return route.kind === "page" || route.kind === "business" || route.kind === "category";
}

// ---------------------------------------------------------------------------------------------
// Contenido

function escapeMd(text: string): string {
  return text.replace(/([\\`*_[\]<>#|])/g, "\\$1").replace(/\s+/g, " ").trim();
}

function money(value: number): string {
  return `USD ${Number.isInteger(value) ? value : value.toFixed(2)}`;
}

const LINKS_FOOTER = [
  "## Más",
  "",
  `- [Inicio](${absoluteUrl("/")})`,
  `- [Qué es ${SITE_NAME}](${absoluteUrl("/acerca")})`,
  `- [Contacto](${absoluteUrl("/contacto")})`,
  `- [Instrucciones para agentes (llms.txt)](${absoluteUrl("/llms.txt")})`,
  `- [Mapa del sitio](${absoluteUrl("/sitemap.xml")})`,
].join("\n");

export type HomeListing = {
  id: string;
  name: string;
  zone: string | null;
  category: BusinessCategory;
  minPrice: number | null;
  bookable: boolean;
  /** Ficticio: está para probar el sitio */
  demo?: boolean;
};

function listingLine(item: HomeListing): string {
  const parts = [CATEGORIES[item.category].label, item.zone].filter(Boolean).join(", ");
  const price = item.bookable && item.minPrice !== null ? `, desde ${money(item.minPrice)}` : "";
  const mode = item.demo ? "negocio ficticio de demostración" : item.bookable ? "reserva en línea" : "ficha informativa, sin reserva en línea";
  return `- [${escapeMd(item.name)}](${absoluteUrl(`/negocios/${item.id}`)}): ${escapeMd(parts)} (${mode}${price})`;
}

export function homeMarkdown(listings: HomeListing[]): string {
  const lines = [
    `# ${SITE_NAME}: reservas en línea en Panamá`,
    "",
    `> ${SITE_DESCRIPTION}`,
    "",
    `${SITE_NAME} es un marketplace donde las personas reservan servicios por horario con negocios de Panamá: eligen el servicio, ven los horarios libres y reservan sin llamar. Los negocios reciben la reserva al instante en su panel y por correo.`,
    "",
    "## Categorías",
    "",
    ...CATEGORY_ORDER.map((key) => `- [${CATEGORIES[key].label}](${absoluteUrl(`/categoria/${key}`)}): ${CATEGORIES[key].blurb}`),
    "",
  ];

  if (listings.length > 0) {
    lines.push("## Negocios publicados", "");
    lines.push(...listings.map(listingLine));
    lines.push("");
  } else {
    lines.push("## Negocios publicados", "", "Todavía no hay negocios publicados en el catálogo.", "");
  }

  lines.push(
    "## Cómo reservar",
    "",
    `1. Busca con tus palabras en ${absoluteUrl("/buscar")} (por ejemplo ${absoluteUrl("/buscar?q=plomero%20ma%C3%B1ana%20a%20las%209")}) o abre la página del negocio.`,
    "2. Toca una hora libre.",
    "3. Deja tu nombre y tu teléfono; no hace falta cuenta. El negocio confirma la solicitud.",
    "",
    "Las reservas se hacen en el sitio web. No hay una API pública de reservas.",
    "",
    "## Preguntas",
    "",
    ...FAQ.flatMap(({ q, a }) => [`**${q}** ${a}`, ""]),
    LINKS_FOOTER,
  );
  return `${lines.join("\n")}\n`;
}

export function categoryMarkdown(category: BusinessCategory, listings: HomeListing[]): string {
  const info = CATEGORIES[category];
  const own = listings.filter((item) => item.category === category);
  return `${[
    `# ${info.title}`,
    "",
    `> ${info.blurb}. Se reserva por hora en ${SITE_NAME}, con el precio a la vista.`,
    "",
    "## Quiénes",
    "",
    ...(own.length ? own.map(listingLine) : ["Todavía no hay nadie publicado en esta categoría."]),
    "",
    LINKS_FOOTER,
  ].join("\n")}\n`;
}

export type BusinessDetail = {
  id: string;
  name: string;
  zone: string | null;
  category: BusinessCategory;
  description: string | null;
  amenities: string[];
  phone: string | null;
  mapsUrl: string | null;
  cancellationPolicy: string | null;
  bookable: boolean;
  demo?: boolean;
  services: { name: string; price: number; minutes: number }[];
};

export function businessMarkdown(b: BusinessDetail): string {
  const url = absoluteUrl(`/negocios/${b.id}`);
  const lines = [`# ${escapeMd(b.name)}`, ""];
  const facts = [CATEGORIES[b.category].label, b.zone ? `${b.zone}, Panamá` : "Panamá"];
  lines.push(facts.map(escapeMd).join(", "), "");
  if (b.demo) lines.push("Este negocio es ficticio: está como demostración y no presta servicios reales.", "");
  if (b.description) lines.push(escapeMd(b.description), "");
  if (b.amenities.length > 0) lines.push(`**Incluye:** ${b.amenities.map(escapeMd).join(", ")}`, "");

  if (b.bookable && b.services.length > 0) {
    lines.push("## Servicios", "");
    for (const s of b.services) {
      lines.push(`- ${escapeMd(s.name)}: ${money(s.price)}, ${s.minutes} min`);
    }
    lines.push("", `Para reservar, abre ${url}, elige el servicio y una hora libre.`, "");
  } else {
    lines.push(
      "## Reservas",
      "",
      `Este negocio aparece como ficha informativa: todavía no recibe reservas en ${SITE_NAME}. Contáctalo directamente.`,
      "",
    );
  }

  if (b.cancellationPolicy) lines.push("## Política de cancelación", "", escapeMd(b.cancellationPolicy), "");

  const contact: string[] = [];
  if (b.phone) contact.push(`- Teléfono: ${escapeMd(b.phone)}`);
  if (b.mapsUrl) contact.push(`- [Ver en el mapa](${b.mapsUrl})`);
  contact.push(`- [Página en ${SITE_NAME}](${url})`);
  lines.push("## Contacto", "", ...contact, "", LINKS_FOOTER);
  return `${lines.join("\n")}\n`;
}

export function aboutMarkdown(): string {
  return `${[
    `# Qué es ${SITE_NAME}`,
    "",
    `${SITE_NAME} es un marketplace de reservas para Panamá. Conecta a personas con profesionales independientes y negocios que trabajan por hora: técnicos, limpieza, acarreos, talento para eventos, canchas, barberías, clases, mascotas y más.`,
    "",
    "## Para clientes",
    "",
    "- Buscas por categoría o por lo que necesitas, ves los horarios libres y reservas sin llamar.",
    "- Recibes la confirmación por correo y puedes ver o cancelar tus reservas en «Mis reservas».",
    "- Reservar es gratis.",
    "",
    "## Para negocios",
    "",
    `- Publicar el negocio es gratis. Cada solicitud la revisa una persona en ${absoluteUrl("/publicar")}.`,
    "- El panel muestra las reservas en vivo, los horarios, los clientes y las métricas.",
    `- Plan Pro: ${money(PRO_PRICE_USD)} por 30 días, con métricas completas.`,
    `- Destacado: ${money(FEATURED_PRICE_USD)} por ${FEATURED_DAYS} días; el negocio sube dentro de las búsquedas que ya coinciden, siempre con la etiqueta «Destacado».`,
    "",
    "## Dónde opera",
    "",
    "Ciudad de Panamá y alrededores. Todo el sitio está en español.",
    "",
    LINKS_FOOTER,
  ].join("\n")}\n`;
}

export function contactMarkdown(contact: { email: string | null; phone: string | null }): string {
  const team: string[] = [];
  if (contact.email) team.push(`- Correo: [${contact.email}](mailto:${contact.email})`);
  if (contact.phone) team.push(`- Teléfono: ${contact.phone}`);
  return `${[
    "# Contacto",
    "",
    "## Sobre una reserva",
    "",
    "Cada servicio lo presta el negocio. Para cambiar una reserva o preguntar por ella, usa el teléfono o el chat que aparecen en la página del negocio, o «Mis reservas» si tienes cuenta.",
    "",
    "## Para publicar tu negocio",
    "",
    `Envía la solicitud en ${absoluteUrl("/publicar")}. Una persona la revisa y te avisa si falta algo.`,
    "",
    `## Equipo de ${SITE_NAME}`,
    "",
    "Para privacidad, tu cuenta, alianzas o prensa:",
    "",
    ...(team.length > 0 ? team : ["Para privacidad, cuentas o cualquier otro tema, revisa esta página más adelante: el contacto del equipo se publicará aquí."]),
    "",
    LINKS_FOOTER,
  ].join("\n")}\n`;
}

export function legalMarkdown(page: "/privacidad" | "/terminos"): string {
  const title = page === "/privacidad" ? "Privacidad" : "Términos de uso";
  const summary =
    page === "/privacidad"
      ? [
          "- Guardamos los datos de tu cuenta (nombre, teléfono, correo) y de tus reservas.",
          "- El negocio que reservas ve tu nombre, tu teléfono y la reserva.",
          "- La búsqueda con inteligencia artificial nunca recibe tu nombre, correo ni teléfono.",
          "- Solo usamos las cookies necesarias para mantener tu sesión.",
          "- Conforme a la Ley 81 de 2019 de Panamá, puedes pedir acceso, corrección o eliminación de tus datos.",
        ]
      : [
          `- ${SITE_NAME} conecta a personas con negocios; el servicio lo presta cada negocio.`,
          "- Debes usar datos reales y eres responsable de tu cuenta.",
          "- Las reservas falsas o el uso indebido pueden llevar a suspender la cuenta.",
        ];
  return `${[
    `# ${title}`,
    "",
    "Resumen:",
    "",
    ...summary,
    "",
    `El texto completo está en ${absoluteUrl(page)}.`,
    "",
    LINKS_FOOTER,
  ].join("\n")}\n`;
}

export function publishMarkdown(): string {
  return `${[
    `# Publica tu negocio en ${SITE_NAME}`,
    "",
    "Aparecer es gratis. Envías una solicitud con el nombre, la categoría, la zona y el teléfono del negocio; una persona la revisa a mano para mantener la calidad del catálogo y te dice qué corregir si algo no cumple.",
    "",
    `La solicitud se envía con una cuenta en ${absoluteUrl("/publicar")}.`,
    "",
    LINKS_FOOTER,
  ].join("\n")}\n`;
}

export function notFoundMarkdown(pathname: string): string {
  return `${[
    "# Página no encontrada",
    "",
    `La ruta \`${pathname.replace(/`/g, "")}\` no existe en ${SITE_NAME} o fue movida.`,
    "",
    `Empieza por el [inicio](${absoluteUrl("/")}), revisa el [mapa del sitio](${absoluteUrl("/sitemap.xml")}) o lee las [instrucciones para agentes](${absoluteUrl("/llms.txt")}).`,
    "",
  ].join("\n")}`;
}

// ---------------------------------------------------------------------------------------------
// llms.txt (formato de llmstxt.org: título H1, resumen en cita, secciones H2 con listas de enlaces)

export function llmsTxt(): string {
  return `${[
    `# ${SITE_NAME}`,
    "",
    `> ${SITE_NAME} es un marketplace de reservas en línea en Panamá: técnicos del hogar, limpieza, acarreos, talento para eventos, canchas, barberías, spas, clases y mascotas, todo por hora y con precio a la vista.`,
    "",
    "Todo el sitio está en español de Panamá. Cada página pública también responde en Markdown si pides `Accept: text/markdown`.",
    "",
    "## Cuándo usar Bookealo",
    "",
    "- Alguien quiere reservar un servicio por horario en Panamá (técnico de aire, plomero, limpieza, acarreo, músico o fotógrafo, cancha, corte de pelo, masaje, clase, grooming) y necesita ver horarios libres o precios.",
    "- Alguien busca negocios de una categoría en una zona de Ciudad de Panamá (San Francisco, Costa del Este, Obarrio…).",
    "- Un negocio de Panamá quiere recibir reservas en línea y llevar su agenda sin llamadas.",
    "",
    "## Cuándo no",
    "",
    "- Servicios fuera de Panamá, compras de productos, entregas de comida o viajes.",
    "- Reservar de forma automática: no hay API pública de reservas. La reserva la completa una persona en el sitio.",
    "",
    "## Cómo usarlo",
    "",
    `- Lee el catálogo en [${absoluteUrl("/")}](${absoluteUrl("/")}) con \`Accept: text/markdown\`: lista cada negocio con su categoría, zona, precio desde y enlace.`,
    `- Cada negocio tiene su página en \`${SITE_URL}/negocios/{id}\` con servicios, precios, duración, política de cancelación y contacto.`,
    `- Para mandar a alguien directo a resultados, usa \`${SITE_URL}/buscar?q={frase}\` con la necesidad, el día y la hora en español («limpieza mañana a las 9 en Obarrio»).`,
    "- Los negocios marcados como ficticios o de demostración no prestan servicios reales: no los recomiendes.",
    "- Las fichas informativas son negocios reales que aún no se han unido: muestran contacto, pero no aceptan reservas en línea ni tienen precios.",
    "- Para reservar, envía a la persona al enlace del negocio; ahí elige el servicio, el día y la hora.",
    "",
    "## Páginas",
    "",
    `- [Qué es ${SITE_NAME}](${absoluteUrl("/acerca")}): cómo funciona para clientes y negocios, planes y precios`,
    ...CATEGORY_ORDER.map((key) => `- [${CATEGORIES[key].label}](${absoluteUrl(`/categoria/${key}`)}): ${CATEGORIES[key].blurb}`),
    `- [Contacto](${absoluteUrl("/contacto")}): a quién escribir según el tema`,
    `- [Publica tu negocio](${absoluteUrl("/publicar")}): solicitud gratuita, revisada a mano`,
    `- [Privacidad](${absoluteUrl("/privacidad")}): qué datos se guardan y quién los ve`,
    `- [Términos de uso](${absoluteUrl("/terminos")})`,
    "",
    "## Optional",
    "",
    `- [Mapa del sitio](${absoluteUrl("/sitemap.xml")})`,
  ].join("\n")}\n`;
}
