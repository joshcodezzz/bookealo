import type { Metadata } from "next";
import { BusinessCatalog } from "@/components/businesses/BusinessCatalog";
import { homeJsonLd, serializeJsonLd } from "@/lib/agent/jsonld";
import { getCatalogForPage } from "@/lib/catalog";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

// Estática: la misma página para todos, rehecha en segundo plano como mucho una vez por minuto. La hora,
// las horas libres y la sesión se resuelven en el navegador.
export const revalidate = 60;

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

export default async function HomePage() {
  const catalog = await getCatalogForPage();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(homeJsonLd()) }} />
      <BusinessCatalog catalog={catalog} />
    </>
  );
}
