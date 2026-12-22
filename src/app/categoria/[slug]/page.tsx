import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CategoryLive } from "@/components/business/CategoryLive";
import { Cover } from "@/components/catalog/Cover";
import { getCatalogForPage } from "@/lib/catalog";
import { sliceCatalog } from "@/lib/catalog-types";
import { CATEGORIES, CATEGORY_ORDER, CATEGORY_TONE, isBusinessCategory } from "@/lib/categories";

export const revalidate = 60;
export const dynamicParams = false;

export function generateStaticParams() {
  return CATEGORY_ORDER.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/categoria/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  if (!isBusinessCategory(slug)) return {};
  const info = CATEGORIES[slug];
  const description = `${info.blurb}. Mira precios y horas libres en Ciudad de Panamá y reserva sin llamar.`;
  return {
    title: info.title,
    description,
    alternates: { canonical: `/categoria/${slug}` },
    openGraph: { type: "website", url: `/categoria/${slug}`, title: info.title, description, images: [{ url: `/renders/${slug}-1-1280.webp` }] },
  };
}

export default async function CategoryPage({ params }: PageProps<"/categoria/[slug]">) {
  const { slug } = await params;
  if (!isBusinessCategory(slug)) notFound();
  const catalog = sliceCatalog(await getCatalogForPage(), (b) => b.category === slug);
  const info = CATEGORIES[slug];
  const tone = CATEGORY_TONE[slug];
  const index = CATEGORY_ORDER.indexOf(slug);
  const others = [1, 2, 3].map((step) => CATEGORY_ORDER[(index + step) % CATEGORY_ORDER.length]);

  return (
    <>
      <div className="relative overflow-hidden" style={{ background: tone.field, color: tone.ink }}>
        <div className="absolute bottom-0 right-0 h-[270px] w-full min-[900px]:h-full min-[900px]:w-[54%]">
          <Cover src={`/renders/${slug}-1`} category={slug} alt="" sizes="(min-width: 900px) 54vw, 100vw" priority />
          <span aria-hidden="true" className="absolute inset-0 min-[900px]:hidden" style={{ background: `linear-gradient(to bottom, ${tone.field}, transparent 34%)` }} />
          <span aria-hidden="true" className="absolute inset-0 max-[899px]:hidden" style={{ background: `linear-gradient(to right, ${tone.field}, transparent 38%)` }} />
        </div>
        <div className="wrap relative flex min-h-[380px] flex-col pb-[270px] pt-8 min-[900px]:min-h-[440px] min-[900px]:justify-end min-[900px]:pb-14">
          <h1 className="display max-w-[16ch] text-[clamp(36px,4.7vw,66px)]">{info.title}</h1>
          <p className="mt-4 max-w-[36ch] text-[18px] min-[900px]:text-[20px]">Precios y horas libres a la vista. Tocas una y queda reservada.</p>
        </div>
      </div>
      <div className="wrap py-10 min-[900px]:py-14">
        <CategoryLive catalog={catalog} category={slug} />
        <p className="mt-10 text-[17px] text-sub">
          También puedes reservar{" "}
          {others.map((other, i) => (
            <span key={other}>
              {i === 0 ? "" : i === others.length - 1 ? " y " : ", "}
              <Link href={`/categoria/${other}`} className="bk-ul text-ink">
                {CATEGORIES[other].short}
              </Link>
            </span>
          ))}
          .
        </p>
      </div>
    </>
  );
}
