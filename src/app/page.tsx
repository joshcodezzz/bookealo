import type { Metadata } from "next";
import { BusinessCatalog } from "@/components/businesses/BusinessCatalog";
import { PageHeader } from "@/components/layout/PageHeader";
import { ErrorState } from "@/components/ui/States";
import { getAuthContext } from "@/lib/auth";
import { translateError } from "@/lib/errors";
import { getPublicCatalog } from "@/lib/catalog";
import { toCatalogBusinesses } from "@/lib/catalog-view";
import { featuredSeed } from "@/lib/featured";
import { homeJsonLd, serializeJsonLd } from "@/lib/agent/jsonld";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  // Reemplaza el openGraph del layout: se repiten sus campos y se agrega la dirección.
  openGraph: {
    type: "website",
    url: "/",
    siteName: SITE_NAME,
    locale: "es_PA",
    title: `${SITE_NAME}: reservas en línea en Panamá`,
    description: SITE_DESCRIPTION,
  },
};

function StructuredData() {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(homeJsonLd()) }}
    />
  );
}

export default async function HomePage() {
  // El catálogo público viene de la caché (60 s) y la sesión se lee a la vez: no hay cascada de consultas.
  const [catalog, { profile }] = await Promise.all([
    getPublicCatalog(),
    getAuthContext(),
  ]);
  const { error: businessesError } = catalog;

  if (businessesError) {
    return (
      <div className="mx-auto max-w-[1024px] space-y-8 px-6 pt-10 min-[900px]:px-[22px] min-[900px]:pt-20">
        <StructuredData />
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

  const catalogBusinesses = toCatalogBusinesses(catalog);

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
    <>
      <StructuredData />
      <BusinessCatalog
        businesses={catalogBusinesses}
        showSuggestions={profile?.role === "customer"}
        accountLink={accountLink}
        featuredSeed={featuredSeed()}
      />
    </>
  );
}
