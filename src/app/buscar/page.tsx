import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchPage } from "@/components/search/SearchPage";
import { getCatalogForPage } from "@/lib/catalog";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Buscar",
  description: "Di qué necesitas y cuándo, con tus palabras, y reserva una hora libre en Panamá.",
  alternates: { canonical: "/buscar" },
};

export default async function BuscarPage() {
  const catalog = await getCatalogForPage();
  return (
    <Suspense fallback={<Shell />}>
      <SearchPage catalog={catalog} />
    </Suspense>
  );
}

/** Lo que se ve mientras llega la frase de la dirección: el mismo lugar para todo, sin saltos. */
function Shell() {
  return (
    <div className="wrap min-h-svh pb-20 pt-8 min-[900px]:pb-28 min-[900px]:pt-14">
      <h1 className="display text-[clamp(30px,4.4vw,56px)]">¿Qué necesitas?</h1>
      <div aria-hidden="true" className="mt-5 h-[64px] max-w-[760px] rounded-[18px] bg-panel ring-1 ring-line min-[900px]:h-[72px]" />
    </div>
  );
}
