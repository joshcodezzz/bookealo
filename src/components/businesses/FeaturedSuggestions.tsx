import { BusinessShelfCard } from "@/components/businesses/StoreShelf";
import { getPublicCatalog } from "@/lib/catalog";
import { toCatalogBusinesses } from "@/lib/catalog-view";
import type { BusinessCategory } from "@/lib/categories";
import { featuredSeed, promoteFeatured } from "@/lib/featured";

const MAX_SUGGESTIONS = 3;

/**
 * Al pie de la página de un negocio: destacados de la misma categoría. Si no hay ninguno, no se
 * muestra nada (no se rellena con otros). En una ficha informativa ayuda a reservar en otro lado.
 */
export async function FeaturedSuggestions({
  currentId,
  category,
  listedOnly,
}: {
  currentId: string;
  category: BusinessCategory;
  listedOnly: boolean;
}) {
  const catalog = await getPublicCatalog();
  if (catalog.error) return null;

  const candidates = toCatalogBusinesses(catalog).filter(
    (b) => b.featured && b.id !== currentId && b.category === category,
  );
  if (candidates.length === 0) return null;

  // Todos los que se muestran aquí son destacados: rotan cada día y todos llevan la etiqueta.
  const picks = promoteFeatured(candidates, `${featuredSeed()}:${category}:ficha`)
    .slice(0, MAX_SUGGESTIONS)
    .map((b) => ({ ...b, promoted: true }));

  return (
    <section aria-labelledby="bk-parecidos" className="mt-16 border-t border-white/10 pt-8 min-[900px]:mt-24 min-[900px]:pt-10">
      <h2
        id="bk-parecidos"
        className="text-[24px] font-semibold leading-[1.17] tracking-[-0.012em] text-[#f5f5f7] min-[900px]:text-[28px]"
      >
        {listedOnly ? "Reserva en un lugar parecido." : "También te puede interesar."}
        <span className="text-[#86868b]"> {listedOnly ? "Estos sí reciben reservas aquí." : "Negocios parecidos con reservas en línea."}</span>
      </h2>
      <div className="mt-6 grid grid-cols-2 gap-3 min-[560px]:gap-5 min-[900px]:grid-cols-3">
        {picks.map((business) => (
          <BusinessShelfCard key={business.id} business={business} fluid />
        ))}
      </div>
    </section>
  );
}
