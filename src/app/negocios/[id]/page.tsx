import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink, MessageButton } from "@/components/businesses/BusinessLinks";
import { BusinessGallery } from "@/components/businesses/BusinessGallery";
import { BusinessServicesSection } from "@/components/businesses/BusinessServicesSection";
import { FeaturedSuggestions } from "@/components/businesses/FeaturedSuggestions";
import { NextOpeningCard } from "@/components/businesses/NextOpeningCard";
import { Artwork } from "@/components/ui/Artwork";
import { ExternalLinkIcon } from "@/components/ui/Icons";
import { businessJsonLd, serializeJsonLd } from "@/lib/agent/jsonld";
import { objectName } from "@/lib/art";
import { getCatalog } from "@/lib/catalog";
import { sliceCatalog } from "@/lib/catalog-types";
import { CATEGORIES } from "@/lib/categories";
import { getBusinessMedia } from "@/lib/media-public";

// Estática y compartida por todos: la hora, la sesión y las horas libres se resuelven en el navegador.
export const revalidate = 60;

export async function generateStaticParams() {
  const { businesses } = await getCatalog();
  return businesses.map((b) => ({ id: b.id }));
}

async function find(id: string) {
  const catalog = await getCatalog();
  // Si la base no responde, es un error pasajero: no se guarda un «no existe» falso.
  if (catalog.error) throw new Error(catalog.error);
  return { catalog, business: catalog.businesses.find((b) => b.id === id) ?? null };
}

export async function generateMetadata({ params }: PageProps<"/negocios/[id]">): Promise<Metadata> {
  const { business } = await find((await params).id);
  if (!business) return { title: "Negocio no encontrado" };
  const where = business.zone ? `${business.zone}, Panamá` : "Panamá";
  const description = business.services.length
    ? `Reserva en ${business.name}, ${where}: ${business.services.slice(0, 3).map((s) => s.name.toLowerCase()).join(", ")}. Precios y horas libres a la vista.`
    : `${business.name}, ${where}.`;
  return {
    title: `${business.name}, ${CATEGORIES[business.category].label} en ${business.zone ?? "Panamá"}`,
    description,
    alternates: { canonical: `/negocios/${business.id}` },
    openGraph: { type: "website", url: `/negocios/${business.id}`, title: business.name, description, ...(business.cover && !objectName(business.cover) ? { images: [{ url: business.cover }] } : {}) },
    // Los negocios de demostración son ficticios: no van a los buscadores.
    ...(business.demo ? { robots: { index: false, follow: true } } : {}),
  };
}

const BLOCK_TITLE = "text-[20px] font-semibold leading-[1.1] tracking-[-0.02em] text-[#f5f5f7]";
const BLOCK_TEXT = "mt-3 text-[16px] leading-[1.5] text-[#86868b] min-[900px]:text-[17px]";
/** Reseñas de uso reales: solo se dicen cuando el número ya significa algo. */
const SOCIAL_PROOF_MIN = 10;

export default async function BusinessPage({ params }: PageProps<"/negocios/[id]">) {
  const { id } = await params;
  const { catalog: full, business } = await find(id);
  if (!business) notFound();
  const catalog = sliceCatalog(full, (b) => b.category === business.category);
  const media = await getBusinessMedia(business.id);

  return (
    <div>
      {business.demo || business.listedOnly ? null : <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(businessJsonLd(business)) }} />}
      <BackLink />

      {/* En el teléfono, la primera pantalla es el nombre, la próxima hora libre y la foto; el texto viene después. */}
      <div className="mt-6 flex flex-col min-[900px]:mt-9">
        <header className="bk-rise" style={{ animationDelay: "80ms" }}>
          <p className="text-[16px] font-medium text-[#86868b] min-[900px]:text-[18px]">
            {CATEGORIES[business.category].label} en {business.zone ?? "Panamá"}
          </p>
          <h1 className="mt-2 max-w-[860px] text-[40px] font-semibold leading-[1.05] tracking-[-0.035em] text-[#f5f5f7] min-[900px]:text-[72px]">{business.name}</h1>
        </header>

        {business.services.length > 0 && <NextOpeningCard catalog={catalog} business={business} className="mt-6 min-[900px]:order-2 min-[900px]:mt-9" />}

        <div className="group relative isolate mt-6 h-[240px] overflow-hidden rounded-[24px] min-[640px]:h-[340px] min-[900px]:order-3 min-[900px]:mt-14 min-[900px]:h-[400px]">
          <Artwork src={business.cover} alt={`Portada de ${business.name}`} category={business.category} size="cover" priority />
          {business.owned && <MessageButton businessId={business.id} />}
        </div>

        <div className="mt-7 max-w-[760px] min-[900px]:order-1 min-[900px]:mt-5">
          {business.demo && <p className="mb-4 rounded-[16px] bg-[#1d1d1f] px-5 py-3.5 text-[15px] leading-[1.45] text-[#f5f5f7]/85">Negocio de demostración: es ficticio. Puedes probar la reserva completa y nadie va a llegar.</p>}
          {business.description && <p className="whitespace-pre-line text-[17px] leading-[1.5] text-[#f5f5f7]/85 min-[900px]:text-[19px]">{business.description}</p>}
          {business.amenities.length > 0 && <p className="mt-4 text-[16px] leading-[1.5] text-[#86868b] min-[900px]:text-[17px]">{business.amenities.join(", ")}.</p>}
          {business.recent >= SOCIAL_PROOF_MIN && <p className="mt-2 text-[16px] text-[#86868b] tabular-nums">{business.recent} reservas en los últimos 30 días.</p>}
          {(business.phone || business.maps) && (
            <div className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-3 text-[16px]">
              {business.phone && (
                <a href={`tel:${business.phone.replace(/[^\d+]/g, "")}`} className="bk-ul bk-tx bk-hit tabular-nums">
                  {business.phone}
                </a>
              )}
              {business.maps && (
                <a href={business.maps} target="_blank" rel="noopener noreferrer" className="bk-ul bk-tx bk-hit inline-flex items-center gap-1.5">
                  Cómo llegar
                  <ExternalLinkIcon className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          )}
        </div>
      </div>

      {media.length > 0 && (
        <div className="mt-16 min-[900px]:mt-24">
          <BusinessGallery media={media} businessName={business.name} />
        </div>
      )}

      {business.listedOnly ? (
        /* Ficha informativa: nadie administra este negocio aquí y no hay nada que reservar. */
        <section aria-labelledby="bk-sin-reservas" className="mt-16 rounded-[28px] bg-[#1d1d1f] p-7 min-[900px]:mt-24 min-[900px]:p-10">
          <h2 id="bk-sin-reservas" className="text-[24px] font-semibold leading-[1.17] tracking-[-0.012em] text-[#f5f5f7] min-[900px]:text-[28px]">
            Este negocio todavía no recibe reservas en Bookealo.
          </h2>
          <p className="mt-3 max-w-[620px] text-[16px] leading-[1.5] text-[#86868b] min-[900px]:text-[17px]">
            Esta ficha se creó con información pública. El negocio no la ha reclamado y, por ahora, no tiene relación con Bookealo. Para reservar, contáctalo directamente.
          </p>
          <p className="mt-6 text-[16px] text-[#f5f5f7] min-[900px]:text-[17px]">
            ¿Es tu negocio?{" "}
            <Link href="/publicar" className="bk-link">
              Actívalo gratis
            </Link>
          </p>
        </section>
      ) : (
        <>
          <div id="horas" className="mt-16 scroll-mt-20 min-[900px]:mt-24">
            <BusinessServicesSection catalog={catalog} business={business} />
          </div>

          <section aria-label="Cancelación y pago" className="mt-14 grid gap-10 sm:grid-cols-2 min-[900px]:mt-20 min-[900px]:gap-16">
            <div>
              <h2 className={BLOCK_TITLE}>Cancelación</h2>
              <p className={BLOCK_TEXT}>{business.policy ?? "Para cambiar o cancelar a última hora, avísale directamente al negocio."}</p>
            </div>
            <div>
              <h2 className={BLOCK_TITLE}>Pago</h2>
              <p className={BLOCK_TEXT}>Directo al negocio, en el lugar. Aquí no se cobra nada. Los precios están en dólares.</p>
            </div>
          </section>
        </>
      )}

      <FeaturedSuggestions catalog={catalog} business={business} />
    </div>
  );
}
