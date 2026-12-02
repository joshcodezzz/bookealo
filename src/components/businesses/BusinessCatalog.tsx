"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SuggestedForYou } from "@/components/businesses/SuggestedForYou";
import {
  FeaturedCarousel,
  HeroBlock,
  PhotoFan,
  PromoTile,
} from "@/components/businesses/HomeShowcase";
import {
  BusinessShelfCard,
  ShelfHeading,
} from "@/components/businesses/StoreShelf";
import { Button } from "@/components/ui/Button";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { SearchIcon } from "@/components/ui/Icons";
import { EmptyState } from "@/components/ui/States";
import { formatUSD } from "@/lib/currency";
import {
  CATEGORIES,
  CATEGORY_ORDER,
  categoryCountLabel,
  type ArtKind,
  type BusinessCategory,
} from "@/lib/categories";
import {
  hasAnyFilter,
  interpretLocally,
  normalizeText,
  type SearchFilters,
  type SearchInterpretation,
} from "@/lib/smart-search";

export type CatalogBusiness = {
  id: string;
  name: string;
  zone: string | null;
  cover_image_url: string | null;
  amenities: string[];
  category: BusinessCategory;
  artKind: ArtKind;
  minPrice: number | null;
  serviceCount: number;
  /** Hora legible de la primera franja libre que queda hoy, o null si no hay (o no se pudo verificar) */
  todayFirstSlot: string | null;
  /** Reservas reales (pendientes o confirmadas) creadas en los últimos 30 días */
  recentBookings: number;
  /** Ficha informativa: sin servicios cargados, todavía no se puede reservar aquí */
  listedOnly?: boolean;
};

type BusinessCatalogProps = {
  businesses: CatalogBusiness[];
  /** Solo para clientes con sesión: muestra «Para ti» con sugerencias según sus reservas. */
  showSuggestions?: boolean;
  /** Segundo enlace del encabezado, según quién mira: iniciar sesión, mis reservas, mi panel… */
  accountLink?: { href: string; label: string };
};

/** Contenedor centrado al ancho de lectura de apple.com */
function Container({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`mx-auto w-full max-w-[1024px] px-6 min-[900px]:px-[22px] ${className}`}
    >
      {children}
    </div>
  );
}

/** Ley de Hick: cuántas opciones se muestran de entrada en cada punto de decisión. */
const VISIBLE_CATEGORIES = 5;
const MAX_TODAY = 4;
const MAX_FEATURED = 5;

export function BusinessCatalog({
  businesses,
  showSuggestions = false,
  accountLink = { href: "/login", label: "Iniciar sesión" },
}: BusinessCatalogProps) {
  const [query, setQuery] = useState("");
  const [selectedZone, setSelectedZone] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] =
    useState<BusinessCategory | null>(null);
  const [onlyToday, setOnlyToday] = useState(false);
  // Ver todo el catálogo o solo las fichas informativas, sin otro filtro.
  const [browse, setBrowse] = useState<"all" | "soon" | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const categoryNavRef = useRef<HTMLElement>(null);

  const anyAvailableToday = businesses.some((b) => b.todayFirstSlot);

  const countByCategory = useMemo(() => {
    const counts = Object.fromEntries(
      CATEGORY_ORDER.map((c) => [c, 0]),
    ) as Record<BusinessCategory, number>;
    // Solo cuenta lo que ya se puede reservar; las fichas informativas no suman.
    businesses.forEach((b) => {
      if (!b.listedOnly) counts[b.category] += 1;
    });
    return counts;
  }, [businesses]);

  // Ley de Hick: a la vista solo las categorías con más oferta; el resto va detrás de «Más».
  const [showAllCategories, setShowAllCategories] = useState(false);

  // Primero las categorías que ya tienen negocios, de más a menos; las demás llevan «Pronto».
  // La fila de categorías y los estantes siguen este mismo orden.
  const orderedCategories = useMemo(() => {
    const listed = (c: BusinessCategory) =>
      businesses.filter((b) => b.category === c && b.listedOnly).length;
    return [...CATEGORY_ORDER].sort(
      (a, b) =>
        countByCategory[b] - countByCategory[a] || listed(b) - listed(a),
    );
  }, [countByCategory, businesses]);

  const zones = useMemo(() => {
    const unique = new Set<string>();
    businesses.forEach((b) => {
      const z = b.zone?.trim();
      if (z) unique.add(z);
    });
    return Array.from(unique).sort((a, b) => a.localeCompare(b, "es"));
  }, [businesses]);

  // ── Búsqueda inteligente ────────────────────────────────────────────────
  // Coincidencia literal primero (instantánea). Si la frase no coincide con nada o parece
  // lenguaje natural, se interpreta: al momento con reglas locales y luego con IA en /api/ai-search.
  const trimmedQuery = query.trim();
  const [smart, setSmart] = useState<
    (SearchInterpretation & { forQuery: string }) | null
  >(null);
  const [smartLoading, setSmartLoading] = useState(false);

  const matchesBase = (b: CatalogBusiness) =>
    (!selectedZone || (b.zone?.trim() ?? "") === selectedZone) &&
    (!selectedCategory || b.category === selectedCategory) &&
    (!onlyToday || Boolean(b.todayFirstSlot)) &&
    (browse !== "soon" || Boolean(b.listedOnly));

  const literalMatches = useMemo(() => {
    const q = normalizeText(trimmedQuery);
    return businesses.filter((b) => {
      if (!matchesBase(b)) return false;
      if (!q) return true;
      const haystack = normalizeText(
        [
          b.name,
          b.zone ?? "",
          CATEGORIES[b.category].label,
          ...b.amenities,
        ].join(" "),
      );
      return haystack.includes(q);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    businesses,
    trimmedQuery,
    selectedZone,
    selectedCategory,
    onlyToday,
    browse,
  ]);

  // Solo se interpreta cuando la frase no coincide literalmente con ningún negocio.
  const needsInterpretation =
    trimmedQuery.length >= 3 && literalMatches.length === 0;

  useEffect(() => {
    if (!needsInterpretation) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSmartLoading(true);
      try {
        const response = await fetch("/api/ai-search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: trimmedQuery, zones }),
          signal: controller.signal,
        });
        if (!response.ok) return;
        const data = (await response.json()) as SearchInterpretation;
        if (data?.filters) setSmart({ ...data, forQuery: trimmedQuery });
      } catch {
        // Sin conexión o cancelado: se quedan las reglas locales.
      } finally {
        if (!controller.signal.aborted) setSmartLoading(false);
      }
    }, 450);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [needsInterpretation, trimmedQuery, zones]);

  // Filtros entendidos para la frase actual: los de la IA si ya llegaron; si no, los locales.
  const understood: (SearchFilters & { source: "ai" | "local" }) | null =
    useMemo(() => {
      if (!needsInterpretation) return null;
      if (
        smart &&
        smart.forQuery === trimmedQuery &&
        hasAnyFilter(smart.filters)
      ) {
        return { ...smart.filters, source: smart.source };
      }
      const local = interpretLocally(trimmedQuery, zones);
      return local ? { ...local, source: "local" } : null;
    }, [needsInterpretation, smart, trimmedQuery, zones]);

  const smartMatches = useMemo(() => {
    if (!understood) return null;
    return businesses.filter((b) => {
      if (!matchesBase(b)) return false;
      if (understood.category && b.category !== understood.category)
        return false;
      if (understood.zone && (b.zone?.trim() ?? "") !== understood.zone)
        return false;
      if (understood.today && !b.todayFirstSlot) return false;
      if (
        understood.maxPrice !== null &&
        (b.minPrice === null || b.minPrice > understood.maxPrice)
      ) {
        return false;
      }
      const name = normalizeText(b.name);
      return understood.terms.every((t) => name.includes(t));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businesses, understood, selectedZone, selectedCategory, onlyToday]);

  const usingSmart = Boolean(smartMatches && understood);

  const filteredBusinesses = useMemo(() => {
    const list = usingSmart && smartMatches ? smartMatches : literalMatches;
    // Lo que se puede reservar hoy va primero; el resto conserva su orden.
    // Y las fichas informativas, que no se pueden reservar, quedan al final.
    return [...list].sort(
      (a, b) =>
        Number(Boolean(a.listedOnly)) - Number(Boolean(b.listedOnly)) ||
        Number(Boolean(b.todayFirstSlot)) - Number(Boolean(a.todayFirstSlot)),
    );
  }, [usingSmart, smartMatches, literalMatches]);

  const understoodChips = useMemo(() => {
    if (!usingSmart || !understood) return [];
    const chips: string[] = [];
    if (understood.category) chips.push(CATEGORIES[understood.category].label);
    if (understood.zone) chips.push(understood.zone);
    if (understood.today) chips.push("Disponible hoy");
    if (understood.maxPrice !== null)
      chips.push(`Hasta ${formatUSD(understood.maxPrice)}`);
    understood.terms.forEach((t) => chips.push(`«${t}»`));
    return chips;
  }, [usingSmart, understood]);

  const hasActiveFilter = Boolean(
    query.trim() || selectedZone || selectedCategory || onlyToday || browse,
  );

  // Sin filtros se agrupa por categoría, para que los precios se comparen entre iguales.
  // Un estante por categoría, solo con negocios que ya se pueden reservar.
  const groups = useMemo(() => {
    if (hasActiveFilter) return null;
    return orderedCategories
      .map((category) => ({
        category,
        items: filteredBusinesses.filter(
          (b) => b.category === category && !b.listedOnly,
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [hasActiveFilter, filteredBusinesses, orderedCategories]);

  // Las fichas informativas van juntas en un solo estante, al final.
  const comingSoon = useMemo(
    () => businesses.filter((b) => b.listedOnly),
    [businesses],
  );

  const clearFilters = () => {
    setQuery("");
    setSelectedZone(null);
    setSelectedCategory(null);
    setOnlyToday(false);
    setBrowse(null);
    window.scrollTo({ top: 0 });
  };

  // Al pasar de la portada a los resultados, la página vuelve arriba, donde está el buscador.
  useEffect(() => {
    if (hasActiveFilter) window.scrollTo({ top: 0 });
  }, [hasActiveFilter]);

  const pickCategory = (category: BusinessCategory) => {
    const next = selectedCategory === category ? null : category;
    setSelectedCategory(next);
    if (next) {
      // Los resultados quedan justo debajo de la fila de categorías. Solo se mueve la página
      // si no se ven (por ejemplo, al elegir desde un estante de más abajo), y entonces se
      // deja la fila arriba para poder cambiar de categoría sin volver a subir.
      requestAnimationFrame(() => {
        const top = resultsRef.current?.getBoundingClientRect().top;
        if (top === undefined) return;
        if (top < 0 || top > window.innerHeight * 0.6) {
          categoryNavRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }
      });
    }
  };

  const selectedInfo = selectedCategory ? CATEGORIES[selectedCategory] : null;
  // Solo se sugieren negocios que ya se pueden reservar.
  const bookable = useMemo(
    () => businesses.filter((b) => !b.listedOnly),
    [businesses],
  );
  // Lo que más decide una reserva es si hay turno hoy: va en el primer estante.
  const availableNow = useMemo(
    () =>
      businesses.filter((b) => b.todayFirstSlot !== null).slice(0, MAX_TODAY),
    [businesses],
  );

  const selectedIsEmpty = selectedCategory
    ? countByCategory[selectedCategory] === 0
    : false;
  // Si la categoría elegida está entre las ocultas, la fila se muestra completa.
  const categoriesExpanded =
    showAllCategories ||
    (selectedCategory !== null &&
      orderedCategories.indexOf(selectedCategory) >= VISIBLE_CATEGORIES);
  const visibleCategories = categoriesExpanded
    ? orderedCategories
    : orderedCategories.slice(0, VISIBLE_CATEGORIES);

  // ---------- Piezas compartidas por la portada y la vista de resultados ----------

  const searchControls = (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1 basis-full min-[720px]:basis-0">
          <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#86868b]" />
          <input
            ref={searchInputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Prueba: barbería hoy en Costa del Este"
            aria-label="Buscar negocios"
            autoComplete="off"
            enterKeyHint="search"
            className="h-[52px] w-full rounded-[14px] border border-white/[0.12] bg-[#1d1d1f] pl-11 pr-4 text-[17px] text-[#f5f5f7] placeholder-[#86868b] outline-none transition duration-300 focus:border-[#0071e3] focus:shadow-[0_0_0_4px_rgba(0,113,227,0.25)]"
          />
        </div>

        {zones.length > 1 && (
          <div className="relative min-w-0 flex-1 min-[720px]:w-[210px] min-[720px]:flex-none">
            <label htmlFor="bk-zona" className="sr-only">
              Zona
            </label>
            <select
              id="bk-zona"
              value={selectedZone ?? ""}
              onChange={(event) => setSelectedZone(event.target.value || null)}
              className="h-[52px] w-full cursor-pointer appearance-none rounded-[14px] border border-white/[0.12] bg-[#1d1d1f] pl-4 pr-10 text-[17px] text-[#f5f5f7] outline-none transition duration-300 focus:border-[#0071e3] focus:shadow-[0_0_0_4px_rgba(0,113,227,0.25)]"
            >
              <option value="">Todas las zonas</option>
              {zones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </select>
            <svg
              aria-hidden="true"
              viewBox="0 0 12 12"
              className="pointer-events-none absolute right-4 top-1/2 h-3 w-3 -translate-y-1/2 text-[#86868b]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M2.5 4.5 6 8l3.5-3.5" />
            </svg>
          </div>
        )}

        {anyAvailableToday && hasActiveFilter && (
          <button
            type="button"
            aria-pressed={onlyToday}
            onClick={() => setOnlyToday((v) => !v)}
            className={`bk-tx inline-flex h-[52px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[14px] border px-5 text-[15px] font-medium min-[900px]:text-[17px] ${
              onlyToday
                ? "border-[#34c470] bg-[#34c470] text-[#0a2e18]"
                : "border-[#34c470]/40 bg-transparent text-[#34c470] hover:border-[#34c470]"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${onlyToday ? "bg-[#0a2e18]" : "bg-[#34c470]"}`}
            />
            Disponible hoy
          </button>
        )}
      </div>

      {(understoodChips.length > 0 ||
        (smartLoading && needsInterpretation)) && (
        <div
          aria-live="polite"
          className="flex flex-wrap items-center gap-2 pt-3 text-[13px] text-[#86868b]"
        >
          <span className="inline-flex items-center gap-1.5">
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              className={`h-3.5 w-3.5 text-[#2997ff] ${smartLoading ? "animate-pulse" : ""}`}
              fill="currentColor"
            >
              <path d="M8 1l1.6 4.4L14 7l-4.4 1.6L8 13l-1.6-4.4L2 7l4.4-1.6z" />
            </svg>
            {understoodChips.length > 0
              ? understood?.source === "ai"
                ? "Búsqueda con IA:"
                : "Entendí:"
              : "Interpretando…"}
          </span>
          {understoodChips.map((chip) => (
            <span
              key={chip}
              className="rounded-full border border-[#2997ff]/40 px-2.5 py-0.5 text-[12px] font-medium text-[#2997ff]"
            >
              {chip}
            </span>
          ))}
        </div>
      )}
    </>
  );

  const categoryRow = (
    <nav
      ref={categoryNavRef}
      aria-label="Categorías"
      className="bk-shelf-wrap bk-rise scroll-mt-16 pb-12 min-[900px]:pb-16"
      style={{ animationDelay: "160ms" }}
    >
      <div className="bk-shelf">
        <div className="bk-shelf-track bk-shelf-track--fill">
          {visibleCategories.map((category) => {
            const info = CATEGORIES[category];
            const count = countByCategory[category];
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                aria-pressed={active}
                onClick={() => pickCategory(category)}
                className={`group flex cursor-pointer flex-col items-center text-center outline-none transition-opacity duration-300 ${
                  count === 0 && !active
                    ? "opacity-55 hover:opacity-100 focus-visible:opacity-100"
                    : ""
                }`}
              >
                <span
                  className={`grid h-[72px] w-[72px] place-items-center rounded-[22px] transition-[background-color,color,transform] duration-300 [transition-timing-function:cubic-bezier(0.23,1,0.32,1)] group-active:scale-[0.94] group-focus-visible:ring-2 group-focus-visible:ring-[#2997ff] ${
                    active
                      ? "bg-[#0071e3] text-white"
                      : "bg-[#1d1d1f] text-[#f5f5f7]/90 group-hover:bg-[#2c2c2e]"
                  }`}
                >
                  <CategoryIcon category={category} className="h-8 w-8" />
                </span>
                <span className="mt-3 block text-[14px] font-semibold leading-[1.22] tracking-[-0.016em] text-[#f5f5f7]">
                  {info.label}
                </span>
                <span className="mt-1 block text-[12px] leading-[1.33] text-[#86868b] tabular-nums">
                  {count > 0 ? categoryCountLabel(category, count) : "Pronto"}
                </span>
              </button>
            );
          })}
          {orderedCategories.length > VISIBLE_CATEGORIES && (
            <button
              type="button"
              aria-expanded={categoriesExpanded}
              onClick={() => setShowAllCategories((v) => !v)}
              className="group flex cursor-pointer flex-col items-center text-center outline-none"
            >
              <span className="grid h-[72px] w-[72px] place-items-center rounded-[22px] border border-white/[0.14] text-[#f5f5f7]/90 transition-[background-color,transform] duration-300 [transition-timing-function:cubic-bezier(0.23,1,0.32,1)] group-hover:bg-[#1d1d1f] group-active:scale-[0.94] group-focus-visible:ring-2 group-focus-visible:ring-[#2997ff]">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-7 w-7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                >
                  {categoriesExpanded ? (
                    <path d="M6 12h12" />
                  ) : (
                    <path d="M12 6v12M6 12h12" />
                  )}
                </svg>
              </span>
              <span className="mt-3 block text-[14px] font-semibold leading-[1.22] tracking-[-0.016em] text-[#f5f5f7]">
                {categoriesExpanded ? "Menos" : "Más"}
              </span>
              <span className="mt-1 block text-[12px] leading-[1.33] text-[#86868b] tabular-nums">
                {categoriesExpanded
                  ? "Ocultar"
                  : `${orderedCategories.length - VISIBLE_CATEGORIES} categorías`}
              </span>
            </button>
          )}
        </div>
      </div>
    </nav>
  );

  const resultsView = (
    <section aria-label="Resultados">
      <ShelfHeading
        lead={selectedInfo ? `${selectedInfo.label}.` : "Resultados."}
        rest={
          <span aria-live="polite" className="tabular-nums">
            {filteredBusinesses.length}{" "}
            {filteredBusinesses.length === 1 ? "resultado" : "resultados"}
          </span>
        }
        action={
          <button
            type="button"
            onClick={clearFilters}
            className="bk-link inline-flex min-h-11 cursor-pointer items-center text-[15px] min-[900px]:text-[17px]"
          >
            Limpiar
          </button>
        }
      />
      <Container>
        {filteredBusinesses.length === 0 ? (
          selectedInfo && selectedIsEmpty ? (
            <EmptyState
              icon={
                <CategoryIcon
                  category={selectedCategory!}
                  className="h-5 w-5"
                />
              }
              title={`${selectedInfo.label} llega pronto`}
              description={`${selectedInfo.blurb}. Todavía no hay nadie publicado en esta categoría.`}
              action={
                <Button variant="secondary" size="sm" onClick={clearFilters}>
                  Ver todos los negocios
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={<SearchIcon className="h-5 w-5" />}
              title={
                query.trim()
                  ? `Sin resultados para “${query.trim()}”`
                  : onlyToday
                    ? "No quedan horarios libres hoy con estos filtros"
                    : "No hay resultados con estos filtros"
              }
              description={
                onlyToday
                  ? "Quita «Disponible hoy» para ver horarios de los próximos días."
                  : "Prueba con otro término, otra categoría u otra zona."
              }
              action={
                <Button variant="secondary" size="sm" onClick={clearFilters}>
                  Limpiar filtros
                </Button>
              }
            />
          )
        ) : (
          <div className="grid grid-cols-2 gap-3 min-[560px]:gap-5 min-[900px]:grid-cols-3">
            {filteredBusinesses.map((business) => (
              <BusinessShelfCard
                key={business.id}
                business={business}
                context={
                  selectedCategory
                    ? undefined
                    : CATEGORIES[business.category].label
                }
                fluid
                reveal
              />
            ))}
          </div>
        )}
      </Container>
    </section>
  );

  if (businesses.length === 0) {
    return (
      <div className="pb-16 pt-10 min-[900px]:pb-24 min-[900px]:pt-16">
        <Container>
          <EmptyState
            icon={<SearchIcon className="h-5 w-5" />}
            title="Todavía no hay negocios disponibles"
            description="Pronto verás negocios y freelancers disponibles para reservar en Panamá."
          />
        </Container>
      </div>
    );
  }

  // ---------- Portada: bloques apilados, cuadrícula 2×3 y carrusel ----------
  const heroGroups = (groups ?? []).slice(0, 2);
  const todayCount = businesses.filter((b) => b.todayFirstSlot !== null).length;
  const featured = [...bookable]
    .sort(
      (a, b) =>
        Number(Boolean(b.cover_image_url)) -
          Number(Boolean(a.cover_image_url)) ||
        Number(Boolean(b.todayFirstSlot)) - Number(Boolean(a.todayFirstSlot)) ||
        b.recentBookings - a.recentBookings,
    )
    .slice(0, MAX_FEATURED);

  // Un solo árbol para la portada y los resultados: el buscador no se vuelve a montar al escribir.
  const showcase = !hasActiveFilter;

  return (
    <div className={showcase ? "bg-white" : "bg-black pb-16 min-[900px]:pb-24"}>
      <div className={showcase ? "flex flex-col gap-3" : ""}>
        {/* Bloque 1: la marca, dos acciones y el buscador. Con filtros queda solo el buscador. */}
        <HeroBlock
          collapsed={!showcase}
          tone="dark"
          titleAs="h1"
          title="Bookealo"
          subtitle="Reserva lo que necesitas en Panamá."
          actions={[
            anyAvailableToday
              ? { label: "Disponible hoy", onClick: () => setOnlyToday(true) }
              : { label: "Ver negocios", onClick: () => setBrowse("all") },
            {
              label: "Ver categorías",
              onClick: () =>
                categoryNavRef.current?.scrollIntoView({
                  behavior: "smooth",
                  block: "center",
                }),
            },
          ]}
          visual={<PhotoFan items={featured} tone="dark" />}
        >
          <div
            className={`w-full text-left ${
              showcase ? "mt-7 max-w-[720px] min-[900px]:mt-9" : "max-w-[980px]"
            }`}
          >
            {searchControls}
          </div>
        </HeroBlock>

        {showcase &&
          heroGroups.map((group, index) => {
            const info = CATEGORIES[group.category];
            const tone = index === 0 ? "light" : "dark";
            const withSlot = group.items.some((b) => b.todayFirstSlot);
            return (
              <HeroBlock
                key={group.category}
                tone={tone}
                title={info.label}
                subtitle={`${info.blurb}.`}
                actions={[
                  {
                    label: `Ver ${categoryCountLabel(group.category, group.items.length)}`,
                    onClick: () => pickCategory(group.category),
                  },
                  ...(withSlot
                    ? [
                        {
                          label: "Con turno hoy",
                          onClick: () => {
                            setOnlyToday(true);
                            pickCategory(group.category);
                          },
                        },
                      ]
                    : []),
                ]}
                visual={<PhotoFan items={group.items} tone={tone} />}
              />
            );
          })}
      </div>

      {showcase ? (
        <>
          {/* Cuadrícula 2×3: alterna negro y gris claro */}
          <div className="grid grid-cols-1 gap-3 p-3 min-[900px]:grid-cols-2">
            <PromoTile
              tone="dark"
              title="Disponible hoy"
              subtitle={
                todayCount > 0
                  ? `${todayCount} ${todayCount === 1 ? "negocio con turno" : "negocios con turnos"} para hoy mismo.`
                  : "Mira qué turnos quedan libres esta semana."
              }
              actions={[
                todayCount > 0
                  ? {
                      label: "Ver turnos de hoy",
                      onClick: () => setOnlyToday(true),
                    }
                  : { label: "Ver negocios", onClick: () => setBrowse("all") },
              ]}
              visual={
                <ul className="mb-10 w-full max-w-[360px] space-y-2.5 text-left">
                  {availableNow.slice(0, 3).map((b) => (
                    <li
                      key={b.id}
                      className="flex items-center justify-between gap-3 rounded-[16px] bg-[#1d1d1f] px-4 py-3.5"
                    >
                      <span className="truncate text-[15px] font-semibold text-[#f5f5f7]">
                        {b.name}
                      </span>
                      <span className="shrink-0 text-[13px] font-semibold text-[#34c470] tabular-nums">
                        {b.todayFirstSlot}
                      </span>
                    </li>
                  ))}
                </ul>
              }
            />
            <PromoTile
              tone="light"
              title="Sin crear cuenta"
              subtitle="Eliges el horario, dejas tu nombre y listo."
              actions={[
                { label: "Reservar ahora", onClick: () => setBrowse("all") },
                { label: "Crear cuenta", href: "/registro" },
              ]}
              visual={
                <div className="mb-12 grid h-[210px] w-[210px] place-items-center rounded-full border-[10px] border-[#0071e3]/15 border-t-[#0071e3] min-[900px]:h-[250px] min-[900px]:w-[250px]">
                  <p className="text-[#1d1d1f]">
                    <span className="block text-[64px] font-semibold leading-none tracking-[-0.03em] tabular-nums min-[900px]:text-[80px]">
                      45
                    </span>
                    <span className="mt-1 block text-[17px] text-[#6e6e73]">
                      segundos
                    </span>
                  </p>
                </div>
              }
            />
            <PromoTile
              tone="light"
              title="Busca como hablas"
              subtitle="Escribe lo que necesitas, con tus palabras."
              actions={[
                {
                  label: "Probar",
                  onClick: () => {
                    setQuery("barbería hoy en Costa del Este");
                    window.scrollTo({ top: 0 });
                  },
                },
              ]}
              visual={
                <div className="mb-16 w-full max-w-[400px] space-y-3">
                  <div className="flex h-14 items-center gap-3 rounded-full bg-white px-5 text-left shadow-[0_10px_30px_-10px_rgba(0,0,0,0.25)]">
                    <SearchIcon className="h-4 w-4 shrink-0 text-[#6e6e73]" />
                    <span className="truncate text-[17px] text-[#1d1d1f]">
                      barbería hoy en Costa del Este
                    </span>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    {["Belleza y Estilo", "Costa del Este", "Hoy"].map(
                      (chip) => (
                        <span
                          key={chip}
                          className="rounded-full border border-[#0071e3]/40 px-3 py-1 text-[13px] font-medium text-[#0071e3]"
                        >
                          {chip}
                        </span>
                      ),
                    )}
                  </div>
                </div>
              }
            />
            <PromoTile
              tone="dark"
              title="Pagas en el local"
              subtitle="Sin tarjetas ni cobros por adelantado."
              actions={[
                { label: "Ver negocios", onClick: () => setBrowse("all") },
              ]}
              visual={
                <div className="mb-14 w-full max-w-[340px] rounded-[20px] bg-[#1d1d1f] p-5 text-left">
                  <p className="text-[13px] text-[#86868b]">
                    Total a pagar en el lugar
                  </p>
                  <p className="mt-1 text-[40px] font-semibold leading-none tracking-[-0.02em] text-[#f5f5f7] tabular-nums">
                    USD 0<span className="text-[#86868b]"> hoy</span>
                  </p>
                  <p className="mt-4 border-t border-white/10 pt-3 text-[13px] text-[#86868b]">
                    Reservar no cuesta nada. Pagas al llegar.
                  </p>
                </div>
              }
            />
            <PromoTile
              tone="light"
              title="Próximamente"
              subtitle={
                comingSoon.length > 0
                  ? `${comingSoon.length} negocios más que aún no reciben reservas aquí.`
                  : "Cada semana se suman negocios nuevos."
              }
              actions={
                comingSoon.length > 0
                  ? [{ label: "Ver fichas", onClick: () => setBrowse("soon") }]
                  : [{ label: "Ver negocios", onClick: () => setBrowse("all") }]
              }
              visual={
                <div className="mb-12 flex w-full max-w-[420px] flex-wrap justify-center gap-2">
                  {comingSoon.slice(0, 6).map((b) => (
                    <span
                      key={b.id}
                      className="rounded-full bg-white px-4 py-2 text-[15px] text-[#1d1d1f] shadow-[0_6px_18px_-8px_rgba(0,0,0,0.25)]"
                    >
                      {b.name}
                    </span>
                  ))}
                </div>
              }
            />
            <PromoTile
              tone="dark"
              title="Para negocios"
              subtitle="Recibe reservas sin contestar el teléfono."
              actions={[
                { label: "Publica tu negocio", href: "/publicar" },
                { label: accountLink.label, href: accountLink.href },
              ]}
              visual={
                <div className="bk-promo-art mb-12 grid h-[200px] w-[200px] place-items-center rounded-[48px] min-[900px]:h-[230px] min-[900px]:w-[230px]">
                  <span className="text-[110px] font-semibold leading-none tracking-[-0.04em] text-white">
                    B
                  </span>
                </div>
              }
            />
          </div>

          {/* Carrusel panorámico de negocios destacados */}
          {featured.length > 0 && (
            <section
              aria-labelledby="bk-destacados"
              className="pb-10 min-[900px]:pb-14"
            >
              <h2 id="bk-destacados" className="sr-only">
                Destacados: negocios que puedes reservar ahora
              </h2>
              <FeaturedCarousel
                items={featured}
                contextFor={(b) =>
                  CATEGORIES[(b as CatalogBusiness).category].label
                }
              />
            </section>
          )}

          {/* Categorías y «Para ti», sobre negro, antes del pie */}
          <div className="bg-black pb-16 pt-12 min-[900px]:pb-24 min-[900px]:pt-16">
            {showSuggestions && <SuggestedForYou businesses={bookable} />}
            <ShelfHeading lead="Categorías." rest="Elige por dónde empezar." />
            {categoryRow}
          </div>
        </>
      ) : (
        <>
          {categoryRow}
          <div ref={resultsRef} id="negocios" className="scroll-mt-16">
            {resultsView}
          </div>
        </>
      )}
    </div>
  );
}
