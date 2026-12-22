/**
 * Datos públicos de Bookealo que usan los metadatos, el JSON-LD, el sitemap, llms.txt y las respuestas
 * en Markdown para agentes. Una sola fuente para que todo diga lo mismo.
 */

const DEFAULT_SITE_URL = "https://bookealo-seven.vercel.app";

function cleanUrl(value: string | undefined): string {
  const raw = value?.trim();
  if (!raw) return DEFAULT_SITE_URL;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return DEFAULT_SITE_URL;
    return url.origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

/** Dirección pública canónica. Al comprar un dominio propio, ponlo en NEXT_PUBLIC_SITE_URL. */
export const SITE_URL = cleanUrl(process.env.NEXT_PUBLIC_SITE_URL);

export const SITE_NAME = "Bookealo";

export const SITE_TAGLINE = "Reservas en línea en Panamá";

export const SITE_DESCRIPTION =
  "Reserva por hora a técnicos, limpieza, acarreos, músicos, canchas y más en Panamá. Precios y horas libres a la vista, sin llamar y sin crear cuenta.";

/** Términos de producto que describen Bookealo; también aparecen en el texto del sitio. */
export const SITE_KEYWORDS = [
  "reservas en línea en Panamá",
  "limpieza de casas en Panamá",
  "técnico de aire acondicionado en Panamá",
  "acarreos y mudanzas en Panamá",
  "música para eventos en Panamá",
  "canchas por hora en Panamá",
  "barberías con reserva en Panamá",
];

/** Correo público del equipo (autorizado por el dueño de Bookealo). */
const DEFAULT_CONTACT_EMAIL = "joshuaholness@icloud.com";

/**
 * Contacto del equipo. NEXT_PUBLIC_CONTACT_EMAIL cambia el correo; NEXT_PUBLIC_CONTACT_PHONE (formato
 * internacional, por ejemplo +5076000000) agrega un teléfono. Sin teléfono configurado no se publica.
 */
export function siteContact(): { email: string | null; phone: string | null } {
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || DEFAULT_CONTACT_EMAIL;
  const phone = process.env.NEXT_PUBLIC_CONTACT_PHONE?.trim() ?? "";
  return {
    email: /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) ? email : null,
    phone: /^\+?[0-9 ()-]{7,20}$/.test(phone) ? phone : null,
  };
}

export const SITE_ADDRESS = {
  addressLocality: "Ciudad de Panamá",
  addressRegion: "Panamá",
  addressCountry: "PA",
} as const;

export function absoluteUrl(path: string): string {
  return new URL(path, SITE_URL).toString();
}
