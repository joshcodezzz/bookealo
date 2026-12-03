import {
  BusinessCatalog,
  type CatalogBusiness,
} from "@/components/businesses/BusinessCatalog";
import { PageHeader } from "@/components/layout/PageHeader";
import { ErrorState } from "@/components/ui/States";
import { formatPanamaTime } from "@/lib/dates";
import { getAuthContext } from "@/lib/auth";
import { translateError } from "@/lib/errors";
import { getPublicCatalog } from "@/lib/catalog";
import { parseAmenities } from "@/types/database";
import { resolveArtKind, resolveCategory } from "@/lib/categories";

export default async function HomePage() {
  // El catálogo público viene de la caché (60 s) y la sesión se lee a la vez: no hay cascada de consultas.
  const [catalog, { profile }] = await Promise.all([
    getPublicCatalog(),
    getAuthContext(),
  ]);
  const { businesses, error: businessesError } = catalog;

  if (businessesError) {
    return (
      <div className="mx-auto max-w-[1024px] space-y-8 px-6 pt-10 min-[900px]:px-[22px] min-[900px]:pt-20">
        <PageHeader
          eyebrow="Panamá"
          title="Reserva lo que necesitas en Panamá"
          subtitle="Reserva canchas y servicios por horario en Panamá."
        />
        <ErrorState
          title="No pudimos cargar los negocios"
          message={translateError(businessesError)}
        />
      </div>
    );
  }

  const priceMap = new Map(catalog.prices.map((p) => [p.businessId, p]));
  const todayMap = new Map(catalog.today.map((t) => [t.businessId, t]));
  const bookingCounts = new Map(
    catalog.recentBookings.map((r) => [r.businessId, r.count]),
  );

  const catalogBusinesses: CatalogBusiness[] = (businesses ?? []).map(
    (business) => {
      const stats = priceMap.get(business.id);
      const amenities = parseAmenities(business.amenities);
      const category = resolveCategory(
        business.category,
        business.name,
        ...amenities,
      );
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
        todayFirstSlot: todayMap.has(business.id)
          ? formatPanamaTime(todayMap.get(business.id)!.firstSlotIso)
          : null,
        recentBookings: bookingCounts.get(business.id) ?? 0,
        // Sin servicios y sin dueño es una ficha informativa: todavía no recibe reservas aquí.
        listedOnly: !stats && !business.owner_id,
      };
    },
  );

  // Segundo enlace del encabezado: adonde tiene sentido ir según quién mira.
  const accountLink =
    profile?.role === "customer"
      ? { href: "/mis-reservas", label: "Ver mis reservas" }
      : profile?.role === "business_owner"
        ? { href: "/panel", label: "Ir a mi panel" }
        : profile?.role === "super_admin"
          ? { href: "/admin", label: "Ir al panel de admin" }
          : { href: "/login", label: "Iniciar sesión" };

  return (
    <BusinessCatalog
      businesses={catalogBusinesses}
      showSuggestions={profile?.role === "customer"}
      accountLink={accountLink}
    />
  );
}
