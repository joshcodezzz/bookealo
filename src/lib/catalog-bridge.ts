import type { SupabaseClient } from "@supabase/supabase-js";
import type { BusyRange } from "@/lib/catalog-types";
import type { RawCatalog } from "@/lib/catalog";
import type { Database } from "@/types/database";

/** La base responde que esa función no existe (PostgREST o Postgres). */
export const isMissingFunction = (error: { code?: string } | null) => error?.code === "PGRST202" || error?.code === "42883";

const DAY_MS = 86_400_000;

function toMinutes(time: string | null): number | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(time ?? "");
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/**
 * Puente para una base que todavía no tiene `get_public_catalog` (migración 20261222000000): arma lo
 * mismo con las tablas y funciones públicas. Consulta cada servicio por separado, así que tarda más,
 * pero nadie lo espera: la página se rehace en segundo plano. Al aplicar la migración deja de usarse.
 */
export async function catalogFromTables(supabase: SupabaseClient<Database>, days: number): Promise<RawCatalog> {
  const at = Date.now();
  const { data: businesses, error } = await supabase
    .from("businesses")
    .select("id, name, zone, category, cover_image_url, amenities, description, phone, maps_url, cancellation_policy, owner_id, featured_until, created_at")
    .eq("is_active", true)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });
  if (error) throw new Error(error.message);
  if (!businesses.length) return { at, businesses: [], busy: [] };

  const [services, counts] = await Promise.all([
    supabase
      .from("services")
      .select("id, business_id, name, price, slot_duration_minutes, is_roofed, created_at")
      .in("business_id", businesses.map((b) => b.id))
      .eq("is_active", true)
      .order("created_at", { ascending: true })
      .order("price", { ascending: true }),
    supabase.rpc("get_business_booking_counts", { p_since: new Date(at - 30 * DAY_MS).toISOString() }),
  ]);
  if (services.error) throw new Error(services.error.message);
  const serviceIds = services.data.map((s) => s.id);

  const schedules = serviceIds.length
    ? await supabase.from("schedules").select("service_id, day_of_week, open_time, close_time, is_closed").in("service_id", serviceIds)
    : { data: [], error: null };
  if (schedules.error) throw new Error(schedules.error.message);
  const weeks = new Map(serviceIds.map((id) => [id, Array.from({ length: 7 }, (): number[] | null => null)]));
  for (const row of schedules.data) {
    const [open, close] = [toMinutes(row.open_time), toMinutes(row.close_time)];
    if (!row.is_closed && open !== null && close !== null) weeks.get(row.service_id)![row.day_of_week] = [open, close];
  }

  const [from, to] = [new Date(at).toISOString(), new Date(at + days * DAY_MS).toISOString()];
  const busy = await Promise.all(
    serviceIds.map(async (id): Promise<BusyRange[]> => {
      const taken = await supabase.rpc("get_busy_slots", { p_service_id: id, p_from: from, p_to: to });
      // Sin saber qué está ocupado no se ofrece nada: mejor conservar la página anterior.
      if (taken.error) throw new Error(taken.error.message);
      return taken.data.map((slot) => [id, Date.parse(slot.slot_start) / 1000, Date.parse(slot.slot_end) / 1000]);
    }),
  );
  const recent = new Map((counts.data ?? []).map((row) => [row.business_id, Number(row.booking_count)]));

  return {
    at,
    businesses: businesses.map((b) => ({
      id: b.id,
      name: b.name,
      zone: b.zone,
      category: b.category ?? null,
      cover: b.cover_image_url,
      amenities: b.amenities,
      description: b.description ?? null,
      phone: b.phone ?? null,
      maps: b.maps_url ?? null,
      policy: b.cancellation_policy ?? null,
      owned: Boolean(b.owner_id),
      featuredUntil: b.featured_until ?? null,
      createdAt: b.created_at ?? null,
      recent: recent.get(b.id) ?? 0,
      services: services.data.filter((s) => s.business_id === b.id).map((s) => ({ id: s.id, name: s.name, price: s.price, minutes: s.slot_duration_minutes, roofed: s.is_roofed, week: weeks.get(s.id)! })),
    })),
    busy: busy.flat(),
  };
}
