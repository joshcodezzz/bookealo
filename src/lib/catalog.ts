import { createClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import {
  fetchTodayAvailabilityByBusiness,
  recentWindowStartIso,
} from "@/lib/availability-today";
import type { Database, Json } from "@/types/database";
import { getSupabaseEnv } from "@/lib/supabase/env";

/** Datos públicos del inicio: iguales para todos los visitantes. */
export type PublicCatalog = {
  businesses: {
    id: string;
    name: string;
    zone: string | null;
    cover_image_url: string | null;
    amenities: Json;
    category: string | null;
    owner_id: string | null;
    /** Hasta cuándo está destacado (pagó Destacado); null si no */
    featured_until: string | null;
    /** Fecha de publicación (sitemap) */
    created_at: string | null;
  }[];
  /** Precio mínimo y número de servicios activos por negocio */
  prices: { businessId: string; min: number; count: number }[];
  /** Primera franja libre de hoy por negocio */
  today: { businessId: string; firstSlotIso: string; slotCount: number }[];
  /** Reservas de los últimos 30 días por negocio */
  recentBookings: { businessId: string; count: number }[];
  error: string | null;
};

const CATALOG_SECONDS = 60;

async function loadPublicCatalog(): Promise<PublicCatalog> {
  // Cliente sin sesión: solo ve lo público (las reglas de la base de datos lo garantizan).
  const { url, publishableKey } = getSupabaseEnv();
  const supabase = createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: businesses, error } = await supabase
    .from("businesses")
    .select("id, name, zone, cover_image_url, amenities, category, owner_id, featured_until, created_at")
    .eq("is_active", true)
    .order("created_at", { ascending: true });

  if (error)
    return {
      businesses: [],
      prices: [],
      today: [],
      recentBookings: [],
      error: error.message,
    };
  const list = (businesses ?? []).map((b) => ({
    ...b,
    category: b.category ?? null,
    owner_id: b.owner_id ?? null,
    featured_until: b.featured_until ?? null,
    created_at: b.created_at ?? null,
  }));
  if (list.length === 0)
    return {
      businesses: [],
      prices: [],
      today: [],
      recentBookings: [],
      error: null,
    };

  const ids = list.map((b) => b.id);
  const [servicesRes, counts] = await Promise.all([
    supabase
      .from("services")
      .select("id, business_id, price, slot_duration_minutes")
      .in("business_id", ids)
      .eq("is_active", true),
    supabase.rpc("get_business_booking_counts", {
      p_since: recentWindowStartIso(30),
    }),
  ]);
  const services = servicesRes.data ?? [];

  const availability = await fetchTodayAvailabilityByBusiness(
    supabase,
    services,
  ).catch(() => new Map<string, { firstSlotIso: string; slotCount: number }>());

  const priceMap = new Map<string, { min: number; count: number }>();
  for (const service of services) {
    const price = Number(service.price);
    const existing = priceMap.get(service.business_id);
    priceMap.set(
      service.business_id,
      existing
        ? { min: Math.min(existing.min, price), count: existing.count + 1 }
        : { min: price, count: 1 },
    );
  }

  return {
    businesses: list,
    prices: [...priceMap].map(([businessId, v]) => ({ businessId, ...v })),
    today: [...availability].map(([businessId, v]) => ({ businessId, ...v })),
    recentBookings: counts.error
      ? []
      : (counts.data ?? []).map((row) => ({
          businessId: row.business_id,
          count: Number(row.booking_count),
        })),
    error: null,
  };
}

/**
 * Catálogo del inicio guardado 60 segundos: la página no consulta la base de datos en cada visita.
 * Un cambio (nuevo negocio, turno tomado) se ve como máximo un minuto después.
 */
export const getPublicCatalog = unstable_cache(
  loadPublicCatalog,
  ["public-catalog-v3"],
  {
    revalidate: CATALOG_SECONDS,
    tags: ["catalog"],
  },
);
