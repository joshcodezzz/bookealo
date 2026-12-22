"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import { CategoryRow } from "@/components/businesses/CategoryRow";
import { HomeSearch } from "@/components/businesses/HomeSearch";
import { ClearButton, Container, ResultGrid } from "@/components/businesses/ResultGrid";
import { BusinessShelfCard, CategoryTile, Shelf, ShelfHeading, ShelfInfoCard, ShelfLeadCard, ShelfStack, type ShelfItem } from "@/components/businesses/StoreShelf";
import { SuggestedForYou } from "@/components/businesses/SuggestedForYou";
import { Button } from "@/components/ui/Button";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { BookingsIcon, CalendarIcon, ClockIcon, ExternalLinkIcon, SearchIcon, ShieldIcon } from "@/components/ui/Icons";
import { EmptyState } from "@/components/ui/States";
import { objectName } from "@/lib/art";
import { boardFrom, boardPreview } from "@/lib/board";
import { minPrice, type Catalog, type CatalogBusiness } from "@/lib/catalog-types";
import { CATEGORIES, CATEGORY_ORDER, type BusinessCategory } from "@/lib/categories";
import { useLiveCatalog } from "@/lib/client/catalog-store";
import { NO_FILTERS, setHomeFilters, useHomeFilters } from "@/lib/client/home-store";
import { useSession } from "@/lib/client/session";
import { formatUSD } from "@/lib/currency";
import { promoteFeatured } from "@/lib/featured";
import { indexBusy, openingsFrom } from "@/lib/slots";
import { momentAt } from "@/lib/when";

/** El buscador pesa: se descarga al tocar la caja (o en un rato libre), no con la portada. */
const loadSearch = () => import("@/components/businesses/SearchResults").then((m) => m.SearchResults);
const SearchResults = dynamic(loadSearch, { ssr: false, loading: () => <div className="min-h-[60vh]" /> });

const TAGLINE = "Reserva lo que necesitas en Panamá.";
const HEADER_LINK = "inline-flex items-center gap-1 text-[17px] text-[#2997ff] hover:underline";

/** Cuántos negocios caben en «Disponible hoy» antes de mandar a la lista completa. */
const MAX_TODAY = 8;
/** Una categoría tiene estante propio solo cuando ya hay de dónde escoger. */
const OWN_SHELF_MIN = 4;

/** Razones para reservar aquí: cada una describe algo que el sitio ya hace. */
const REASONS: { icon: ReactNode; lead: string; rest: string }[][] = [
  [
    { icon: <ClockIcon className="h-9 w-9 text-[#2997ff]" strokeWidth={1.4} />, lead: "Sin crear cuenta.", rest: "Con tu nombre y tu teléfono basta." },
    { icon: <CalendarIcon className="h-9 w-9 text-[#34c470]" strokeWidth={1.4} />, lead: "Horas de verdad.", rest: "Solo ves las que están libres ahora mismo." },
  ],
  [
    {
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" className="h-9 w-9 text-[#ff9f0a]">
          <rect x="2.5" y="5.5" width="19" height="13" rx="2.5" />
          <path d="M2.5 10h19M6.5 14.5h4" />
        </svg>
      ),
      lead: "Pagas en el lugar.",
      rest: "Sin adelantos y con el precio a la vista.",
    },
    { icon: <ShieldIcon className="h-9 w-9 text-[#2997ff]" strokeWidth={1.4} />, lead: "Revisados a mano.", rest: "Una persona aprueba cada negocio." },
  ],
  [
    {
      icon: (
        <svg viewBox="0 0 24 24" fill="currentColor" className="h-9 w-9 text-[#34c470]">
          <path d="M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9z" />
          <path d="M18.5 14l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" />
        </svg>
      ),
      lead: "Busca como hablas.",
      rest: "Prueba «el aire no enfría, mañana a las 9».",
    },
    { icon: <BookingsIcon className="h-9 w-9 text-[#ff9f0a]" strokeWidth={1.4} />, lead: "Todo en un sitio.", rest: "Con una cuenta, cancelas sin llamar." },
  ],
];

/** La portada: buscar, ver quién está libre y reservar, en ese orden. */
export function BusinessCatalog({ catalog: initial }: { catalog: Catalog }) {
  const live = useLiveCatalog(initial);
  const { businesses, busyIndex, now, ready } = live;
  const { session } = useSession();
  const filters = useHomeFilters();
  const query = filters.q.trim();
  const resultsRef = useRef<HTMLDivElement>(null);
  const categoryRef = useRef<HTMLElement>(null);

  const moment = useMemo(() => momentAt(now * 1000), [now]);
  const today = now ? moment.date : "";
  const bookable = useMemo(() => businesses.filter((b) => b.services.length > 0), [businesses]);

  const filtered = Boolean(filters.zone || filters.category || filters.today);

  useEffect(() => {
    // Con un enlace que ya trae búsqueda, el guion de <head> esconde la portada hasta llegar aquí.
    delete document.documentElement.dataset.filtro;
    const idle = window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 2500));
    const handle = idle(() => void loadSearch(), { timeout: 8000 });
    return () => (window.cancelIdleCallback ?? window.clearTimeout)(handle);
  }, []);

  const byCategory = useMemo(() => {
    const groups = Object.fromEntries(CATEGORY_ORDER.map((c) => [c, [] as CatalogBusiness[]])) as Record<BusinessCategory, CatalogBusiness[]>;
    bookable.forEach((b) => groups[b.category].push(b));
    return groups;
  }, [bookable]);
  // Las categorías que ya tienen a alguien van primero; las demás dicen «Pronto».
  const categories = useMemo(() => [...CATEGORY_ORDER].sort((a, b) => Number(byCategory[b].length > 0) - Number(byCategory[a].length > 0)), [byCategory]);
  const zones = useMemo(() => [...new Set(businesses.flatMap((b) => (b.zone ? [b.zone] : [])))].sort((a, b) => a.localeCompare(b, "es")), [businesses]);

  // Quién abre más pronto, alternando categorías. Antes de saber la hora se dibuja el orden que había al
  // hacerse la página, sin horas: así nada cambia de lugar cuando llegan.
  const preview = useMemo(() => boardPreview(initial, indexBusy(initial.busy), MAX_TODAY), [initial]);
  const board = useMemo(() => (ready ? boardFrom(businesses, moment, busyIndex, now, moment.date) : null), [ready, businesses, moment, busyIndex, now]);
  const shelf: ShelfItem[] = board ? board.slice(0, MAX_TODAY) : preview;
  const openToday = useMemo(() => new Set((board ?? []).filter((row) => row.slots[0].date === today).map((row) => row.business.id)), [board, today]);
  const soon = board !== null && openToday.size < 2;

  // Con filtros y sin frase: todos los que cumplen, del que abre más pronto al que no tiene horas.
  const results = useMemo((): ShelfItem[] => {
    if (!filtered || query || !now) return [];
    const openings = openingsFrom(bookable, moment, busyIndex, now, { count: 3, maxDays: 14 });
    const open = new Set(openings.map((o) => o.business.id));
    const items: ShelfItem[] = [
      ...openings,
      ...bookable.filter((b) => !open.has(b.id)).map((business) => ({ business, service: business.services[0], slots: [] })),
      // Las fichas informativas no se pueden reservar: quedan al final.
      ...businesses.filter((b) => b.listedOnly).map((business) => ({ business, service: null, slots: [] })),
    ];
    const kept = items.filter(
      ({ business, slots }) =>
        (!filters.zone || business.zone === filters.zone) && (!filters.category || business.category === filters.category) && (!filters.today || Boolean(slots?.some((slot) => slot.date === today))),
    );
    return promoteFeatured(
      kept.map((item) => ({ ...item, id: item.business.id, featured: item.business.featured, listedOnly: item.business.listedOnly })),
      `${today}:resultados`,
    );
  }, [filtered, query, now, bookable, businesses, moment, busyIndex, filters.zone, filters.category, filters.today, today]);

  const clear = () => setHomeFilters(NO_FILTERS);

  const pickCategory = (category: BusinessCategory) => {
    const next = filters.category === category ? null : category;
    setHomeFilters({ category: next, q: "" });
    if (!next) return;
    // Los resultados quedan debajo de la fila de categorías. La página solo se mueve si no se ven.
    requestAnimationFrame(() => {
      const top = resultsRef.current?.getBoundingClientRect().top ?? 0;
      if (top < 0 || top > window.innerHeight * 0.6) categoryRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const listed = businesses.filter((b) => b.listedOnly);
  const demo = bookable.length > 0 && bookable.every((b) => b.demo);
  const selected = filters.category ? CATEGORIES[filters.category] : null;
  const isEmptyCategory = filters.category !== null && byCategory[filters.category].length === 0;

  return (
    <div className="pb-16 min-[900px]:pb-24">
      {/* Encabezado tipo tienda: nombre grande a la izquierda; a la derecha, la frase y dos enlaces */}
      <section className="bk-rise pb-5 pt-7 min-[900px]:pb-9 min-[900px]:pt-16">
        <Container className="flex flex-col gap-1.5 min-[900px]:flex-row min-[900px]:items-center min-[900px]:justify-between min-[900px]:gap-12">
          <h1 className="text-[40px] font-semibold leading-[1.05] tracking-[-0.022em] text-[#f5f5f7] min-[900px]:text-[80px]">
            Bookealo<span className="sr-only">: reserva lo que necesitas en Panamá</span>
          </h1>
          <div className="min-[900px]:max-w-[360px] min-[900px]:text-right">
            <p aria-hidden="true" className="text-[19px] font-semibold leading-[1.21] tracking-[-0.01em] text-[var(--sub)] [text-wrap:balance] min-[900px]:text-[28px] min-[900px]:leading-[1.14] min-[900px]:text-[var(--ink)]">
              {TAGLINE.split(" ").map((word, index) => (
                <span key={index}>
                  <span className="bk-word" style={{ "--w": index } as CSSProperties}>
                    {word}
                  </span>{" "}
                </span>
              ))}
            </p>
            <ul className="mt-3 hidden space-y-1.5 min-[900px]:block">
              <li>
                <button type="button" onClick={() => setHomeFilters({ ...NO_FILTERS, today: true })} className={`${HEADER_LINK} cursor-pointer`}>
                  Ver quién está libre hoy
                  <ExternalLinkIcon className="h-[0.8em] w-[0.8em]" />
                </button>
              </li>
              <li>
                <Link href="/publicar" className={HEADER_LINK}>
                  Publica tu negocio gratis
                  <ExternalLinkIcon className="h-[0.8em] w-[0.8em]" />
                </Link>
              </li>
            </ul>
          </div>
        </Container>
      </section>

      <HomeSearch
        filters={filters}
        zones={zones}
        onSubmit={() => {
          const top = resultsRef.current?.getBoundingClientRect().top ?? 0;
          if (top > window.innerHeight * 0.6) resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        }}
        onReady={() => void loadSearch()}
      />

      {/* Mientras se busca con palabras, los resultados van pegados a la caja. */}
      <CategoryRow ref={categoryRef} hidden={Boolean(query)} categories={categories} counts={byCategory} selected={filters.category} onPick={pickCategory} />

      <div ref={resultsRef} id="negocios" className="scroll-mt-16">
        {businesses.length === 0 && ready ? (
          <Container>
            <EmptyState icon={<SearchIcon className="h-5 w-5" />} title="Todavía no hay negocios disponibles" description="Pronto verás negocios y freelancers disponibles para reservar en Panamá." />
          </Container>
        ) : query ? (
          <SearchResults catalog={live} filters={filters} onClear={clear} />
        ) : filtered ? (
          <section aria-label="Resultados">
            <ShelfHeading
              lead={selected ? `${selected.label}.` : filters.today ? "Libres hoy." : `En ${filters.zone}.`}
              rest={
                <span role="status" className="tabular-nums">
                  {selected ? `${selected.blurb}.` : `${results.length} ${results.length === 1 ? "opción" : "opciones"}${filters.today && filters.zone ? ` en ${filters.zone}` : ""}.`}
                </span>
              }
              action={<ClearButton onClick={clear} />}
            />
            <Container>
              {results.length > 0 ? (
                <ResultGrid items={results} today={today} ready={ready} />
              ) : (
                <EmptyState
                  icon={filters.category ? <CategoryIcon category={filters.category} className="h-5 w-5" /> : <SearchIcon className="h-5 w-5" />}
                  title={selected && isEmptyCategory ? `${selected.label} llega pronto` : "No queda nada libre con estos filtros"}
                  description={selected && isEmptyCategory ? `${selected.blurb}. Aún no hay nadie publicado en esta categoría.` : filters.today ? "Quita «Disponible hoy» para ver los próximos días." : "Prueba con otra categoría o con otra zona."}
                  action={
                    <Button variant="secondary" onClick={clear}>
                      Ver todos los negocios
                    </Button>
                  }
                />
              )}
            </Container>
          </section>
        ) : (
          <div className="space-y-14 min-[900px]:space-y-20">
            {shelf.length > 0 && (
              <section aria-labelledby="bk-hoy">
                <ShelfHeading
                  id="bk-hoy"
                  lead={soon ? "Primeras horas libres." : "Disponible hoy."}
                  rest={soon ? "Hoy ya casi cerraron todos; aparta desde ahora." : "Toca una hora y resérvala."}
                />
                <Shelf
                  label={soon ? "Primeras horas libres" : "Disponible hoy"}
                  order={shelf.map((item) => item.business.id).join()}
                  more={
                    openToday.size > shelf.length ? (
                      <button type="button" onClick={() => setHomeFilters({ today: true })} className="inline-flex min-h-11 cursor-pointer items-center text-[17px] text-[#2997ff] hover:underline">
                        Ver los {openToday.size} de hoy
                      </button>
                    ) : null
                  }
                >
                  {shelf.map((item, index) => (
                    <BusinessShelfCard key={item.business.id} item={item} today={today} priority={index < 2} />
                  ))}
                </Shelf>
                {demo && (
                  <Container className="pt-4">
                    <p className="max-w-[60ch] text-[15px] leading-[1.45] text-[#86868b]">Estos negocios son de demostración: puedes probar la reserva completa y nadie va a llegar.</p>
                  </Container>
                )}
              </section>
            )}

            {session?.role === "customer" && ready && <SuggestedForYou catalog={live} today={today} />}

            <section aria-labelledby="bk-categorias">
              <ShelfHeading id="bk-categorias" lead="Explora por categoría." rest="Para la casa, para un plan o para ti." />
              <Shelf label="Categorías">
                {categories.flatMap((category) => {
                  const group = byCategory[category];
                  if (!group.length) return [];
                  const free = group.filter((b) => openToday.has(b.id)).length;
                  const from = `desde ${formatUSD(Math.min(...group.map((b) => minPrice(b) ?? Number.POSITIVE_INFINITY)))}`;
                  // De los dos objetos de la categoría, el que no está ya en la primera fila.
                  const above = objectName(shelf.find((item) => item.business.category === category)?.business.cover);
                  const object = `${category}-${above === `${category}-1` ? 2 : 1}`;
                  return [
                    <CategoryTile
                      key={category}
                      title={CATEGORIES[category].label}
                      line={free > 0 ? `${free} ${free === 1 ? "libre" : "libres"} hoy, ${from}` : `${from.charAt(0).toUpperCase()}${from.slice(1)}`}
                      object={object}
                      onClick={() => pickCategory(category)}
                    />,
                  ];
                })}
              </Shelf>
            </section>

            {categories
              .filter((category) => byCategory[category].length >= OWN_SHELF_MIN)
              .map((category) => {
                const ids = new Set(byCategory[category].map((b) => b.id));
                const items: ShelfItem[] = ready
                  ? boardFrom(businesses.filter((b) => ids.has(b.id)), moment, busyIndex, now, `${today}:${category}`)
                  : byCategory[category].map((business) => ({ business, service: business.services[0], slots: null }));
                return (
                  <section key={category} aria-labelledby={`cat-${category}`}>
                    <ShelfHeading id={`cat-${category}`} lead={`${CATEGORIES[category].label}.`} rest={`${CATEGORIES[category].blurb}.`} />
                    <Shelf label={CATEGORIES[category].label}>
                      {items.slice(0, MAX_TODAY).map((item) => (
                        <BusinessShelfCard key={item.business.id} item={item} today={today} />
                      ))}
                    </Shelf>
                  </section>
                );
              })}

            {listed.length > 0 && (
              <section aria-labelledby="bk-pronto">
                <ShelfHeading id="bk-pronto" lead="Próximamente." rest="Negocios que aún no reciben reservas aquí." />
                <Shelf label="Próximamente">
                  {listed.map((business) => (
                    <BusinessShelfCard key={business.id} item={{ business, service: null, slots: [] }} today={today} />
                  ))}
                </Shelf>
              </section>
            )}

            <section aria-labelledby="bk-razones">
              <ShelfHeading id="bk-razones" lead="Por qué Bookealo." rest="Reservar debería ser así de simple." />
              <Shelf label="Por qué Bookealo">
                {REASONS.map((pair, index) => (
                  <ShelfStack key={index}>
                    {pair.map((reason) => (
                      <ShelfInfoCard key={reason.lead} icon={reason.icon} lead={reason.lead} rest={reason.rest} />
                    ))}
                  </ShelfStack>
                ))}
                <ShelfLeadCard
                  href="/publicar"
                  eyebrow="Para negocios"
                  title="Recibe reservas sin contestar el teléfono."
                  description="Publicar es gratis y no cobramos comisión."
                  actionLabel="Publica tu negocio"
                  art={<span className="bk-promo-art block h-full w-full" />}
                />
              </Shelf>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
