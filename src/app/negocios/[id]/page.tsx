import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
import { startConversationAction } from "@/actions/chat";
import { Agenda } from "@/components/business/Agenda";
import { MoreLikeThis } from "@/components/business/MoreLikeThis";
import { BusinessGallery } from "@/components/businesses/BusinessGallery";
import { Cover, renderName } from "@/components/catalog/Cover";
import { businessJsonLd, serializeJsonLd } from "@/lib/agent/jsonld";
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
  const render = renderName(business.cover);
  const image = render ? `/renders/${render}-1280.webp` : business.cover;
  return {
    title: `${business.name}, ${CATEGORIES[business.category].label} en ${business.zone ?? "Panamá"}`,
    description,
    alternates: { canonical: `/negocios/${business.id}` },
    openGraph: { type: "website", url: `/negocios/${business.id}`, title: business.name, description, ...(image ? { images: [{ url: image }] } : {}) },
    // Los negocios de demostración son ficticios: no van a los buscadores.
    ...(business.demo ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function BusinessPage({ params }: PageProps<"/negocios/[id]">) {
  const { id } = await params;
  const { catalog: full, business } = await find(id);
  if (!business) notFound();
  const catalog = sliceCatalog(full, (b) => b.category === business.category);
  const media = await getBusinessMedia(business.id);
  const info = CATEGORIES[business.category];

  return (
    <>
      {business.demo || business.listedOnly ? null : <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(businessJsonLd(business)) }} />}
      <article className="wrap grid gap-x-14 gap-y-7 pb-16 min-[900px]:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] min-[900px]:pb-24 min-[900px]:pt-10">
        <div className="min-[900px]:sticky min-[900px]:top-[calc(var(--header)+32px)] min-[900px]:self-start">
          <ViewTransition name={`portada-${business.id}`} share="morph" default="none">
            <div className="-mx-5 aspect-[4/3] overflow-hidden max-[899px]:max-h-[46svh] max-[899px]:w-[calc(100%+40px)] min-[900px]:mx-0 min-[900px]:rounded-[16px]">
              <Cover src={business.cover} category={business.category} alt={`Portada de ${business.name}`} sizes="(min-width: 900px) 620px, 100vw" priority />
            </div>
          </ViewTransition>
        </div>

        <div className="min-w-0">
          <p className="text-[16px] text-sub">
            <Link href={`/categoria/${business.category}`} className="bk-ul">
              {info.short}
            </Link>
            {business.zone ? ` en ${business.zone}` : ""}
          </p>
          <h1 className="display mt-2.5 text-[clamp(36px,4.6vw,64px)]">{business.name}</h1>
          {business.description ? <p className="mt-5 max-w-[56ch] whitespace-pre-line text-[18px] leading-[1.5]">{business.description}</p> : null}
          {business.demo ? <p className="mt-4 rounded-[12px] bg-raised px-4 py-3 text-[15px]">Negocio de demostración: es ficticio. Puedes probar la reserva completa y nadie va a llegar.</p> : null}

          {business.listedOnly ? (
            <div className="mt-8 rounded-[14px] bg-raised p-6">
              <h2 className="wide text-[20px] font-semibold">Todavía no recibe reservas aquí</h2>
              <p className="mt-2 text-[16px] text-sub">Esta ficha se hizo con información pública y el negocio no la ha reclamado. Para reservar, contáctalo directamente.</p>
              <p className="mt-4 text-[16px]">
                ¿Es tuyo?{" "}
                <Link href="/publicar" className="bk-ul font-medium">
                  Actívalo gratis
                </Link>
              </p>
            </div>
          ) : (
            <section aria-label="Horas libres" className="mt-8">
              <Agenda catalog={catalog} business={business} />
            </section>
          )}

          <dl className="mt-8 grid gap-x-10 gap-y-6 text-[16px] sm:grid-cols-2">
            {business.amenities.length ? (
              <div>
                <dt className="font-semibold">Incluye</dt>
                <dd className="mt-1 text-sub">{business.amenities.join(", ")}</dd>
              </div>
            ) : null}
            <div>
              <dt className="font-semibold">Pago</dt>
              <dd className="mt-1 text-sub">Directo al negocio, en el lugar. Precios en dólares.</dd>
            </div>
            <div>
              <dt className="font-semibold">Cancelación</dt>
              <dd className="mt-1 text-sub">{business.policy ?? "Puedes cancelar desde tu reserva hasta que empiece. Si es a última hora, avísale también al negocio."}</dd>
            </div>
            {business.phone || business.maps || business.owned ? (
              <div>
                <dt className="font-semibold">Contacto</dt>
                <dd className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-sub">
                  {business.phone ? (
                    <a href={`tel:${business.phone.replace(/[^\d+]/g, "")}`} className="bk-ul num">
                      {business.phone}
                    </a>
                  ) : null}
                  {business.maps ? (
                    <a href={business.maps} target="_blank" rel="noopener noreferrer" className="bk-ul">
                      Cómo llegar
                    </a>
                  ) : null}
                  {business.owned ? (
                    <form action={startConversationAction.bind(null, business.id)}>
                      <button type="submit" className="bk-ul">
                        Escribirle
                      </button>
                    </form>
                  ) : null}
                </dd>
              </div>
            ) : null}
          </dl>
        </div>
      </article>

      {media.length > 0 ? (
        <div className="wrap pb-16">
          <BusinessGallery media={media} businessName={business.name} />
        </div>
      ) : null}
      <MoreLikeThis catalog={catalog} business={business} />
    </>
  );
}
