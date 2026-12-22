"use client";

import { BusinessShelfCard, type ShelfItem } from "@/components/businesses/StoreShelf";
import type { Catalog, CatalogBusiness } from "@/lib/catalog-types";
import { useLiveCatalog } from "@/lib/client/catalog-store";
import { promoteFeatured } from "@/lib/featured";
import { openingsFrom } from "@/lib/slots";
import { momentAt } from "@/lib/when";

const MAX_SUGGESTIONS = 3;

/**
 * Al pie de la página de un negocio: destacados de la misma categoría. Si no hay ninguno, no se
 * muestra nada (no se rellena con otros). En una ficha informativa ayuda a reservar en otro lado.
 */
export function FeaturedSuggestions({ catalog: initial, business }: { catalog: Catalog; business: CatalogBusiness }) {
  const { businesses, busyIndex, now, ready } = useLiveCatalog(initial);
  if (!ready) return null;
  const today = momentAt(now * 1000);
  const candidates = businesses.filter((b) => b.featured && b.id !== business.id && b.category === business.category);
  // Todos los que se muestran aquí son destacados: rotan cada día y todos llevan la etiqueta.
  const picks = promoteFeatured(candidates, `${today.date}:${business.category}:ficha`).slice(0, MAX_SUGGESTIONS);
  if (picks.length === 0) return null;
  const items = picks.map((b): ShelfItem => {
    const opening = openingsFrom([b], today, busyIndex, now, { count: 3, maxDays: 14 })[0];
    return { business: b, service: opening?.service ?? b.services[0], slots: opening?.slots ?? [], promoted: true };
  });

  return (
    <section aria-labelledby="bk-parecidos" className="mt-16 border-t border-white/10 pt-8 min-[900px]:mt-24 min-[900px]:pt-10">
      <h2 id="bk-parecidos" className="text-[24px] font-semibold leading-[1.17] tracking-[-0.012em] text-[#f5f5f7] min-[900px]:text-[28px]">
        {business.listedOnly ? "Reserva en un lugar parecido." : "También te puede interesar."}
        <span className="text-[#86868b]"> {business.listedOnly ? "Estos sí reciben reservas aquí." : "Negocios parecidos con reservas en línea."}</span>
      </h2>
      <div className="mt-6 grid gap-3 min-[560px]:grid-cols-2 min-[560px]:gap-5 min-[900px]:grid-cols-3">
        {items.map((item) => (
          <BusinessShelfCard key={item.business.id} item={item} today={today.date} fluid />
        ))}
      </div>
    </section>
  );
}
