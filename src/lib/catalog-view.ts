import type { CatalogBusiness } from "@/components/businesses/BusinessCatalog";
import type { PublicCatalog } from "@/lib/catalog";
import { resolveArtKind, resolveCategory } from "@/lib/categories";
import { formatPanamaTime } from "@/lib/dates";
import { isFeaturedActive } from "@/lib/featured";
import { parseAmenities } from "@/types/database";

/** Convierte el catálogo público en las tarjetas que muestran la portada y las sugerencias. */
export function toCatalogBusinesses(catalog: PublicCatalog, now: number = Date.now()): CatalogBusiness[] {
  const priceMap = new Map(catalog.prices.map((p) => [p.businessId, p]));
  const todayMap = new Map(catalog.today.map((t) => [t.businessId, t]));
  const bookingCounts = new Map(catalog.recentBookings.map((r) => [r.businessId, r.count]));

  return (catalog.businesses ?? []).map((business) => {
    const stats = priceMap.get(business.id);
    const amenities = parseAmenities(business.amenities);
    const category = resolveCategory(business.category, business.name, ...amenities);
    // Sin servicios y sin dueño es una ficha informativa: todavía no recibe reservas aquí.
    const listedOnly = !stats && !business.owner_id;
    return {
      id: business.id,
      name: business.name,
      zone: business.zone,
      cover_image_url: business.cover_image_url,
      amenities,
      category,
      artKind: resolveArtKind(category, business.name, ...amenities),
      minPrice: stats ? stats.min : null,
      serviceCount: stats ? stats.count : 0,
      // Se formatea en el servidor para evitar diferencias de Intl al hidratar
      todayFirstSlot: todayMap.has(business.id) ? formatPanamaTime(todayMap.get(business.id)!.firstSlotIso) : null,
      recentBookings: bookingCounts.get(business.id) ?? 0,
      listedOnly,
      // Solo cuenta si de verdad recibe reservas: una ficha informativa nunca se destaca.
      featured: !listedOnly && Boolean(stats) && isFeaturedActive(business.featured_until, now),
    };
  });
}
