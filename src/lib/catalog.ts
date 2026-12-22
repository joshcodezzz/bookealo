import { createClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { artFor } from "@/lib/art";
import { catalogFromTables, isMissingFunction } from "@/lib/catalog-bridge";
import type { BusyRange, Catalog, CatalogBusiness, CatalogService, DayHours } from "@/lib/catalog-types";
import { resolveCategory } from "@/lib/categories";
import { isFeaturedActive } from "@/lib/featured";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { parseAmenities, type Database, type Json } from "@/types/database";

/** Etiqueta de caché: todo lo que muestra el catálogo se invalida con ella (ver refreshCatalog). */
export const CATALOG_TAG = "catalog";
const CATALOG_SECONDS = 60;
const DAYS = 15;

/** Frase con la que se cargaron los negocios ficticios antes de que existiera la columna is_demo. */
const DEMO_LINE = /\s*Negocio de demostración de Bookealo\.?\s*/i;

type RawService = { id: string; name: string; price: number | string; minutes: number; roofed: boolean; week: (number[] | null)[] };
type RawBusiness = {
  id: string;
  name: string;
  zone: string | null;
  category: string | null;
  cover: string | null;
  amenities: Json;
  description: string | null;
  phone: string | null;
  maps: string | null;
  policy: string | null;
  owned: boolean;
  featuredUntil: string | null;
  demo?: boolean;
  createdAt: string | null;
  recent: number;
  services: RawService[];
};
export type RawCatalog = { at: number; businesses: RawBusiness[]; busy: BusyRange[] };

function safeUrl(url: string | null): string | null {
  return url && /^https?:\/\//i.test(url) ? url : null;
}

function toBusiness(raw: RawBusiness, now: number): CatalogBusiness {
  const amenities = parseAmenities(raw.amenities);
  const services: CatalogService[] = raw.services.map((s) => ({
    id: s.id,
    name: s.name,
    price: Number(s.price),
    minutes: s.minutes,
    roofed: s.roofed,
    week: s.week.map((day): DayHours => (day && day[1] > day[0] ? [day[0], day[1]] : null)),
  }));
  const listedOnly = services.length === 0 && !raw.owned;
  const category = resolveCategory(raw.category, raw.name, ...amenities);
  return {
    id: raw.id,
    name: raw.name,
    zone: raw.zone?.trim() || null,
    category,
    cover: raw.cover ?? artFor(category, [raw.name, ...amenities, ...services.map((s) => s.name)]),
    amenities,
    description: raw.description?.split(DEMO_LINE).join(" ").trim() || null,
    phone: raw.phone?.trim() || null,
    maps: safeUrl(raw.maps),
    policy: raw.policy?.trim() || null,
    owned: raw.owned,
    // Solo cuenta si de verdad recibe reservas: una ficha informativa nunca se destaca.
    featured: services.length > 0 && isFeaturedActive(raw.featuredUntil, now),
    listedOnly,
    demo: raw.demo === true || DEMO_LINE.test(raw.description ?? ""),
    recent: raw.recent,
    createdAt: raw.createdAt,
    services,
  };
}

async function loadCatalog(): Promise<Catalog> {
  // Cliente sin sesión: la función de la base solo devuelve lo que ya es público.
  const { url, publishableKey } = getSupabaseEnv();
  const supabase = createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.rpc("get_public_catalog", { p_days: DAYS });
  // Un error no se guarda en caché: se lanza aquí y se convierte en respuesta vacía afuera.
  if (!isMissingFunction(error) && (error || !data)) throw new Error(error?.message ?? "Catálogo vacío");
  const raw = isMissingFunction(error) ? await catalogFromTables(supabase, DAYS) : (data as unknown as RawCatalog);
  return { at: Number(raw.at), businesses: raw.businesses.map((b) => toBusiness(b, Number(raw.at))), busy: raw.busy, error: null };
}

const cachedCatalog = unstable_cache(loadCatalog, ["catalog-v5"], { revalidate: CATALOG_SECONDS, tags: [CATALOG_TAG] });

/**
 * Todo lo público en una sola consulta, guardado 60 segundos: negocios, servicios, horarios y horas
 * ocupadas de los próximos 15 días. Las horas libres se calculan con `src/lib/slots.ts`.
 */
export async function getCatalog(): Promise<Catalog> {
  try {
    return await cachedCatalog();
  } catch (error) {
    return { at: 0, businesses: [], busy: [], error: error instanceof Error ? error.message : "Error desconocido" };
  }
}

/**
 * Para páginas estáticas. Si la base no responde justo al rehacerlas se lanza el error, y así la red de
 * entrega sigue mostrando la última versión buena en vez de guardar una página vacía. Al compilar no
 * hay versión anterior: ahí se acepta vacía y el navegador la completa.
 */
export async function getCatalogForPage(): Promise<Catalog> {
  const catalog = await getCatalog();
  if (catalog.error && process.env.NEXT_PHASE !== "phase-production-build") throw new Error(catalog.error);
  return catalog;
}
