"use client";

import { useMemo } from "react";
import { OpeningRow } from "@/components/catalog/OpeningRow";
import type { Catalog, CatalogBusiness } from "@/lib/catalog-types";
import { CATEGORIES } from "@/lib/categories";
import { useLiveCatalog } from "@/lib/client/catalog-store";
import { promoteFeatured } from "@/lib/featured";
import { nextSlots } from "@/lib/slots";
import { momentAt } from "@/lib/when";

/** Otros de la misma categoría; un Destacado vigente puede ir primero, siempre con su etiqueta. */
export function MoreLikeThis({ catalog: initial, business }: { catalog: Catalog; business: CatalogBusiness }) {
  const { businesses, busyIndex, now, ready } = useLiveCatalog(initial);
  const from = momentAt(now * 1000);
  const others = useMemo(() => promoteFeatured(businesses.filter((b) => b.id !== business.id && b.category === business.category && b.services.length > 0), `${from.date}:${business.id}`).slice(0, 3), [businesses, business.id, business.category, from.date]);
  if (!others.length) return null;
  return (
    <section aria-labelledby="parecidos" className="wrap pb-20 pt-6 min-[900px]:pb-28">
      <h2 id="parecidos" className="display text-[clamp(26px,3vw,40px)]">
        Más de {CATEGORIES[business.category].short}
      </h2>
      <ul className="mt-5 divide-y divide-line border-y border-line">
        {others.map((other) => (
          <OpeningRow key={other.id} business={other} service={other.services[0]} slots={ready ? nextSlots(other.services[0], from, busyIndex, now, 3) : null} promoted={Boolean("promoted" in other && other.promoted)} today={from.date} date={from.date} morph />
        ))}
      </ul>
    </section>
  );
}
