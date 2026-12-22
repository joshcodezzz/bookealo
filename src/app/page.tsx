import type { Metadata } from "next";
import { CategoryWall } from "@/components/home/CategoryWall";
import { Earnings } from "@/components/home/Earnings";
import { HomeLive } from "@/components/home/HomeLive";
import { Questions } from "@/components/home/Questions";
import { Steps } from "@/components/home/Steps";
import { homeJsonLd, serializeJsonLd } from "@/lib/agent/jsonld";
import { getCatalogForPage } from "@/lib/catalog";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

// Estática: la misma página para todos, rehecha como mucho una vez por minuto. La hora, la sesión y las
// horas libres se resuelven en el navegador.
export const revalidate = 60;

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  // Reemplaza el openGraph del layout: se repiten sus campos y se agrega la dirección.
  openGraph: {
    type: "website",
    url: "/",
    siteName: SITE_NAME,
    locale: "es_PA",
    title: `${SITE_NAME}: reserva servicios por hora en Panamá`,
    description: SITE_DESCRIPTION,
  },
};

export default async function HomePage() {
  const catalog = await getCatalogForPage();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(homeJsonLd()) }} />
      <HomeLive catalog={catalog} />
      <CategoryWall />
      <Steps />
      <Earnings />
      <Questions />
    </>
  );
}
