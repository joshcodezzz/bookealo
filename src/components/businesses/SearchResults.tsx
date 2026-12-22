"use client";

import { useMemo, useState } from "react";
import { ClearButton, Container, ResultGrid } from "@/components/businesses/ResultGrid";
import { ShelfHeading, type ShelfItem } from "@/components/businesses/StoreShelf";
import { Button } from "@/components/ui/Button";
import { CloseIcon, SearchIcon } from "@/components/ui/Icons";
import { EmptyState } from "@/components/ui/States";
import { CATEGORIES } from "@/lib/categories";
import type { LiveCatalog } from "@/lib/client/catalog-store";
import type { HomeFilters } from "@/lib/client/home-store";
import { useSearch } from "@/lib/client/use-search";
import { promoteFeatured } from "@/lib/featured";
import type { ChipKey } from "@/lib/search/engine";
import { openingsFrom } from "@/lib/slots";
import { momentAt } from "@/lib/when";

const NO_CHIPS: ReadonlySet<ChipKey> = new Set();

/**
 * Lo que responde el buscador: qué entendió (en etiquetas que se quitan), lo que hay que saber y quién
 * lo hace, con sus horas libres. Va en su propio archivo para que no pese al abrir la portada.
 */
export function SearchResults({ catalog, filters, onClear }: { catalog: LiveCatalog; filters: HomeFilters; onClear: () => void }) {
  const { businesses, busyIndex, now, ready } = catalog;
  const query = filters.q.trim();
  const moment = useMemo(() => momentAt(now * 1000), [now]);
  const today = moment.date;

  // Lo que se quitó con «×» vale para esa frase; al escribir otra cosa se empieza de cero.
  const [dropped, setDropped] = useState<{ query: string; keys: ReadonlySet<ChipKey> }>({ query: "", keys: NO_CHIPS });
  const drop = dropped.query === query ? dropped.keys : NO_CHIPS;
  const { intent, result, chips, thinking, assisted } = useSearch(query, catalog, drop);

  const { zone, category, today: onlyToday } = filters;
  const items = useMemo((): ShelfItem[] => {
    // Un negocio aparece una vez, con el servicio que mejor responde a lo que se pidió.
    const seen = new Set<string>();
    const hits = (result?.hits ?? []).filter(({ business, slots }) => {
      if (seen.has(business.id)) return false;
      if ((zone && business.zone !== zone) || (category && business.category !== category) || (onlyToday && !slots.some((slot) => slot.date === today))) return false;
      seen.add(business.id);
      return true;
    });
    return promoteFeatured(
      hits.map(({ business, service, slots }) => ({ business, service, slots, id: business.id, featured: business.featured, listedOnly: business.listedOnly })),
      `${today}:resultados`,
    );
  }, [result, zone, category, onlyToday, today]);

  // Si lo que se pidió trae poco, debajo van otros de la misma categoría: nadie se queda sin camino.
  const asked = intent?.category ?? null;
  const related = useMemo((): ShelfItem[] => {
    if (!asked || items.length === 0 || items.length > 2) return [];
    const shown = new Set(items.map((item) => item.business.id));
    const others = businesses.filter((b) => b.category === asked && b.services.length > 0 && !shown.has(b.id) && (!zone || b.zone === zone));
    return openingsFrom(others, moment, busyIndex, now, { count: 3, maxDays: 14 }).slice(0, 3);
  }, [asked, items, businesses, zone, moment, busyIndex, now]);

  return (
    <section aria-label="Resultados">
      {chips.length > 0 || thinking ? (
        <Container className="-mt-5 pb-8 min-[900px]:-mt-7">
          <div className="flex min-h-8 flex-wrap items-center gap-2 text-[14px] text-[#86868b]">
            <span role="status" className="inline-flex items-center gap-1.5">
              <svg aria-hidden="true" viewBox="0 0 16 16" className={`h-3.5 w-3.5 text-[#2997ff] ${thinking ? "animate-pulse" : ""}`} fill="currentColor">
                <path d="M8 1l1.6 4.4L14 7l-4.4 1.6L8 13l-1.6-4.4L2 7l4.4-1.6z" />
              </svg>
              {thinking ? "Buscando quién te resuelve eso…" : assisted ? "Elegido con IA:" : "Entendí:"}
            </span>
            {chips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => setDropped({ query, keys: new Set([...drop, chip.key]) })}
                aria-label={`${chip.label}, quitar de la búsqueda`}
                className="bk-tx bk-hit inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#2997ff]/40 pl-3 pr-2 text-[14px] font-medium text-[#2997ff] tabular-nums hover:border-[#2997ff]"
              >
                {chip.label}
                <CloseIcon className="h-3.5 w-3.5 opacity-70" />
              </button>
            ))}
          </div>
        </Container>
      ) : null}

      <ShelfHeading
        lead={items.length > 0 || thinking ? "Resultados." : "Sin resultados."}
        rest={
          <span role="status" className="tabular-nums">
            {items.length > 0 ? `${items.length} ${items.length === 1 ? "opción" : "opciones"}${zone ? ` en ${zone}` : ""}.` : ""}
          </span>
        }
        action={<ClearButton onClick={onClear} />}
      />
      <Container>
        {result && !thinking && (result.missing || result.notes.length > 0) ? (
          <div className="mb-5 space-y-1 text-[16px] leading-[1.45] text-[#f5f5f7]/85">
            {result.missing ? <p>Todavía no hay nadie de «{result.missing}» en Bookealo. Quizás te sirva alguien de lo mismo.</p> : null}
            {result.notes.map((note) => (
              <p key={note}>{note}</p>
            ))}
          </div>
        ) : null}
        {items.length > 0 ? (
          <ResultGrid items={items} today={today} ready={ready} dim={thinking} />
        ) : thinking ? null : (
          <EmptyState
            icon={<SearchIcon className="h-5 w-5" />}
            title={result?.hits.length ? "Nada con esos filtros" : "Todavía no hay quién haga eso"}
            description={result?.hits.length ? "Hay quien lo hace en otra zona, en otra categoría u otro día. Quita un filtro para verlo." : "Prueba diciendo qué necesitas y cuándo, por ejemplo «armar una cama el sábado»."}
            action={
              <Button variant="secondary" onClick={onClear}>
                Ver todos los negocios
              </Button>
            }
          />
        )}
      </Container>

      {related.length > 0 && !thinking ? (
        <div className="pt-12 min-[900px]:pt-16">
          <ShelfHeading lead={`Más en ${CATEGORIES[related[0].business.category].label}.`} />
          <Container>
            <ResultGrid items={related} today={today} ready={ready} />
          </Container>
        </div>
      ) : null}
    </section>
  );
}
