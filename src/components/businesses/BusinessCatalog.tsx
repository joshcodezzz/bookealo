"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Artwork } from "@/components/ui/Artwork";
import { SuggestedForYou } from "@/components/businesses/SuggestedForYou";
import { promoteFeatured } from "@/lib/featured";
import {
  BusinessShelfCard,
  Shelf,
  ShelfHeading,
  ShelfInfoCard,
  ShelfLeadCard,
  ShelfStack,
} from "@/components/businesses/StoreShelf";
import { Button } from "@/components/ui/Button";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import {
  BookingsIcon,
  CalendarIcon,
  ClockIcon,
  ExternalLinkIcon,
  SearchIcon,
  ShieldIcon,
} from "@/components/ui/Icons";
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
  /** Pagó Destacado y está vigente */
  featured?: boolean;
  /** Ocupa un lugar destacado en la lista donde aparece (lo decide promoteFeatured) */
  promoted?: boolean;
};

type BusinessCatalogProps = {
  businesses: CatalogBusiness[];
  /** Solo para clientes con sesión: muestra «Para ti» con sugerencias según sus reservas. */
  showSuggestions?: boolean;
  /** Segundo enlace del encabezado, según quién mira: iniciar sesión, mis reservas, mi panel… */
  accountLink?: { href: string; label: string };
  /** Fecha de Panamá: hace que los destacados se turnen cada día (la calcula el servidor). */
  featuredSeed?: string;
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
    <div className={`mx-auto w-full max-w-[1024px] px-6 min-[900px]:px-[22px] ${className}`}>
      {children}
    </div>
  );
}

const TAGLINE = "Reserva lo que necesitas en Panamá.";

/** Ley de Hick: cuántas opciones se muestran de entrada en cada punto de decisión. */
const VISIBLE_CATEGORIES = 5;
const MAX_TODAY = 4;

const HEADER_LINK = "inline-flex items-center gap-1 text-[17px] text-[#2997ff] hover:underline";

/** Razones para reservar aquí: cada una describe algo que el sitio ya hace. */
const REASONS: { icon: React.ReactNode; lead: string; rest: string }[][] = [
  [
    {
      icon: <ClockIcon className="h-9 w-9 text-[#2997ff]" strokeWidth={1.4} />,
      lead: "Sin crear cuenta.",
      rest: "Reservas en menos de 45 segundos.",
    },
    {
      icon: <CalendarIcon className="h-9 w-9 text-[#34c470]" strokeWidth={1.4} />,
      lead: "Horarios reales.",
      rest: "Ves los turnos libres antes de reservar.",
    },
  ],
  [
    {
      icon: (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-9 w-9 text-[#ff9f0a]"
        >
          <rect x="2.5" y="5.5" width="19" height="13" rx="2.5" />
          <path d="M2.5 10h19M6.5 14.5h4" />
        </svg>
      ),
      lead: "Pagas en el local.",
      rest: "Sin cobros por adelantado.",
    },
    {
      icon: <ShieldIcon className="h-9 w-9 text-[#2997ff]" strokeWidth={1.4} />,
      lead: "Negocios revisados.",
      rest: "Cada publicación se revisa a mano.",
    },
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
      rest: "Prueba «barbería hoy en Costa del Este».",
    },
    {
      icon: <BookingsIcon className="h-9 w-9 text-[#ff9f0a]" strokeWidth={1.4} />,
      lead: "Cambios sin llamadas.",
      rest: "Con tu cuenta, cancelas desde Mis reservas.",
    },
  ],
];

export function BusinessCatalog({
  businesses,
  showSuggestions = false,
  accountLink = { href: "/login", label: "Iniciar sesión" },
  featuredSeed = "",
}: BusinessCatalogProps) {
  const [query, setQuery] = useState("");
  const [selectedZone, setSelectedZone] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] =
    useState<BusinessCategory | null>(null);
  const [onlyToday, setOnlyToday] = useState(false);
  const resultsRef = useRef<HTMLDivElement>(null);
  const categoryNavRef = useRef<HTMLElement>(null);

  const anyAvailableToday = businesses.some((b) => b.todayFirstSlot);

  const countByCategory = useMemo(() => {
    const counts = Object.fromEntries(CATEGORY_ORDER.map((c) => [c, 0])) as Record<
      BusinessCategory,
      number
    >;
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
  const orderedCategories = useMemo(
    () => {
      const listed = (c: BusinessCategory) =>
        businesses.filter((b) => b.category === c && b.listedOnly).length;
      return [...CATEGORY_ORDER].sort(
        (a, b) => countByCategory[b] - countByCategory[a] || listed(b) - listed(a),
      );
    },
    [countByCategory, businesses],
  );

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
  const [smart, setSmart] = useState<(SearchInterpretation & { forQuery: string }) | null>(null);
  const [smartLoading, setSmartLoading] = useState(false);

  const matchesBase = (b: CatalogBusiness) =>
    (!selectedZone || (b.zone?.trim() ?? "") === selectedZone) &&
    (!selectedCategory || b.category === selectedCategory) &&
    (!onlyToday || Boolean(b.todayFirstSlot));

  const literalMatches = useMemo(() => {
    const q = normalizeText(trimmedQuery);
    return businesses.filter((b) => {
      if (!matchesBase(b)) return false;
      if (!q) return true;
      const haystack = normalizeText(
        [b.name, b.zone ?? "", CATEGORIES[b.category].label, ...b.amenities].join(" "),
      );
      return haystack.includes(q);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businesses, trimmedQuery, selectedZone, selectedCategory, onlyToday]);

  // Solo se interpreta cuando la frase no coincide literalmente con ningún negocio.
  const needsInterpretation = trimmedQuery.length >= 3 && literalMatches.length === 0;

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
  const understood: (SearchFilters & { source: "ai" | "local" }) | null = useMemo(() => {
    if (!needsInterpretation) return null;
    if (smart && smart.forQuery === trimmedQuery && hasAnyFilter(smart.filters)) {
      return { ...smart.filters, source: smart.source };
    }
    const local = interpretLocally(trimmedQuery, zones);
    return local ? { ...local, source: "local" } : null;
  }, [needsInterpretation, smart, trimmedQuery, zones]);

  const smartMatches = useMemo(() => {
    if (!understood) return null;
    return businesses.filter((b) => {
      if (!matchesBase(b)) return false;
      if (understood.category && b.category !== understood.category) return false;
      if (understood.zone && (b.zone?.trim() ?? "") !== understood.zone) return false;
      if (understood.today && !b.todayFirstSlot) return false;
      if (understood.maxPrice !== null && (b.minPrice === null || b.minPrice > understood.maxPrice)) {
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
    const sorted = [...list].sort(
      (a, b) =>
        Number(Boolean(a.listedOnly)) - Number(Boolean(b.listedOnly)) ||
        Number(Boolean(b.todayFirstSlot)) - Number(Boolean(a.todayFirstSlot)),
    );
    // Un destacado que coincide con la búsqueda sube al primer lugar, con su etiqueta.
    return promoteFeatured(sorted, `${featuredSeed}:resultados`);
  }, [usingSmart, smartMatches, literalMatches, featuredSeed]);

  const understoodChips = useMemo(() => {
    if (!usingSmart || !understood) return [];
    const chips: string[] = [];
    if (understood.category) chips.push(CATEGORIES[understood.category].label);
    if (understood.zone) chips.push(understood.zone);
    if (understood.today) chips.push("Disponible hoy");
    if (understood.maxPrice !== null) chips.push(`Hasta ${formatUSD(understood.maxPrice)}`);
    understood.terms.forEach((t) => chips.push(`«${t}»`));
    return chips;
  }, [usingSmart, understood]);

  const hasActiveFilter = Boolean(
    query.trim() || selectedZone || selectedCategory || onlyToday,
  );

  // Sin filtros se agrupa por categoría, para que los precios se comparen entre iguales.
  // Un estante por categoría, solo con negocios que ya se pueden reservar.
  const groups = useMemo(() => {
    if (hasActiveFilter) return null;
    return orderedCategories
      .map((category) => ({
        category,
        items: promoteFeatured(
          filteredBusinesses.filter((b) => b.category === category && !b.listedOnly),
          `${featuredSeed}:${category}`,
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [hasActiveFilter, filteredBusinesses, orderedCategories, featuredSeed]);

  // Las fichas informativas van juntas en un solo estante, al final.
  const comingSoon = useMemo(() => businesses.filter((b) => b.listedOnly), [businesses]);

  const clearFilters = () => {
    setQuery("");
    setSelectedZone(null);
    setSelectedCategory(null);
    setOnlyToday(false);
  };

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
          categoryNavRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    }
  };

  const selectedInfo = selectedCategory ? CATEGORIES[selectedCategory] : null;
  // Solo se sugieren negocios que ya se pueden reservar.
  const bookable = useMemo(() => businesses.filter((b) => !b.listedOnly), [businesses]);
  // Lo que más decide una reserva es si hay turno hoy: va en el primer estante.
  // Un destacado con turnos hoy toma la primera tarjeta del estante.
  const availableNow = useMemo(
    () =>
      promoteFeatured(
        businesses.filter((b) => b.todayFirstSlot !== null),
        `${featuredSeed}:hoy`,
      ).slice(0, MAX_TODAY),
    [businesses, featuredSeed],
  );

  const selectedIsEmpty = selectedCategory ? countByCategory[selectedCategory] === 0 : false;
  // Si la categoría elegida está entre las ocultas, la fila se muestra completa.
  const categoriesExpanded =
    showAllCategories ||
    (selectedCategory !== null && orderedCategories.indexOf(selectedCategory) >= VISIBLE_CATEGORIES);
  const visibleCategories = categoriesExpanded
    ? orderedCategories
    : orderedCategories.slice(0, VISIBLE_CATEGORIES);

  return (
    <div className="pb-16 min-[900px]:pb-24">
      {/* Encabezado tipo tienda: nombre grande a la izquierda; a la derecha, la frase y dos enlaces */}
      <section className="bk-rise pb-5 pt-7 min-[900px]:pb-9 min-[900px]:pt-16">
        <Container className="flex flex-col gap-1.5 min-[900px]:flex-row min-[900px]:items-center min-[900px]:justify-between min-[900px]:gap-12">
          <h1 className="text-[40px] font-semibold leading-[1.05] tracking-[-0.022em] text-[#f5f5f7] min-[900px]:text-[80px]">
            Bookealo<span className="sr-only">: reserva lo que necesitas en Panamá</span>
          </h1>
          <div className="min-[900px]:max-w-[360px] min-[900px]:text-right">
            <p
              aria-hidden="true"
              className="text-[19px] font-semibold leading-[1.21] tracking-[-0.01em] text-[#86868b] [text-wrap:balance] min-[900px]:text-[28px] min-[900px]:leading-[1.14] min-[900px]:text-[#f5f5f7]"
            >
              {TAGLINE.split(" ").map((word, index) => (
                <span key={index}>
                  <span className="bk-word" style={{ "--w": index } as CSSProperties}>
                    {word}
                  </span>{" "}
                </span>
              ))}
            </p>
            {/* En el teléfono estos enlaces ya están en la barra inferior y al pie. */}
            <ul className="mt-3 hidden space-y-1.5 min-[900px]:block">
              <li>
                <Link href="/publicar" className={HEADER_LINK}>
                  Publica tu negocio
                  <ExternalLinkIcon className="h-[0.8em] w-[0.8em]" />
                </Link>
              </li>
              <li>
                <Link href={accountLink.href} className={HEADER_LINK}>
                  {accountLink.label}
                  <ExternalLinkIcon className="h-[0.8em] w-[0.8em]" />
                </Link>
              </li>
            </ul>
          </div>
        </Container>
      </section>

      {/* Búsqueda */}
      <section aria-label="Buscar negocios" className="bk-rise pb-9 min-[900px]:pb-11" style={{ animationDelay: "80ms" }}>
        <Container>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-0 flex-1 basis-full min-[720px]:basis-0">
              <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#86868b]" />
              <input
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

            {anyAvailableToday && (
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

          {(understoodChips.length > 0 || (smartLoading && needsInterpretation)) && (
            <div aria-live="polite" className="flex flex-wrap items-center gap-2 pt-3 text-[13px] text-[#86868b]">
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
        </Container>
      </section>

      {/* Fila de categorías: un icono y su nombre, deslizable en pantallas pequeñas */}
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
                    count === 0 && !active ? "opacity-55 hover:opacity-100 focus-visible:opacity-100" : ""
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
                    {categoriesExpanded ? <path d="M6 12h12" /> : <path d="M12 6v12M6 12h12" />}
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

      {/* «Para ti»: se mantiene montado para no volver a pedir las sugerencias al quitar un filtro */}
      {showSuggestions && (
        <div hidden={hasActiveFilter}>
          <SuggestedForYou businesses={bookable} />
        </div>
      )}

      <div ref={resultsRef} id="negocios" className="scroll-mt-16">
        {businesses.length === 0 ? (
          <Container>
            <EmptyState
              icon={<SearchIcon className="h-5 w-5" />}
              title="Todavía no hay negocios disponibles"
              description="Pronto verás negocios y freelancers disponibles para reservar en Panamá."
            />
          </Container>
        ) : groups ? (
          /* Sin filtros: un estante por categoría y, al final, las razones para reservar aquí */
          <div className="space-y-14 min-[900px]:space-y-20">
            {!showSuggestions && availableNow.length >= 2 && (
              <section aria-labelledby="bk-hoy">
                <ShelfHeading id="bk-hoy" lead="Disponible hoy." rest="Reserva un turno para hoy mismo." />
                <Shelf label="Disponible hoy">
                  {availableNow.map((business) => (
                    <BusinessShelfCard
                      key={business.id}
                      business={business}
                      context={CATEGORIES[business.category].label}
                    />
                  ))}
                </Shelf>
              </section>
            )}

            {groups.map((group) => {
              const info = CATEGORIES[group.category];
              const availableToday = group.items.filter((b) => b.todayFirstSlot).length;
              const prices = group.items.flatMap((b) => (b.minPrice === null ? [] : [b.minPrice]));
              return (
                <section key={group.category} aria-labelledby={`cat-${group.category}`}>
                  <ShelfHeading id={`cat-${group.category}`} lead={`${info.label}.`} rest={`${info.blurb}.`} />
                  <Shelf label={info.label}>
                    <ShelfLeadCard
                      eyebrow={categoryCountLabel(group.category, group.items.length)}
                      title={
                        availableToday > 0
                          ? `${availableToday} con turnos libres hoy.`
                          : prices.length > 0
                            ? "Mira horarios y precios."
                            : "Pronto, con reservas en línea."
                      }
                      description={prices.length > 0 ? `Desde ${formatUSD(Math.min(...prices))}` : undefined}
                      actionLabel={`Ver todo en ${info.label}`}
                      onClick={() => pickCategory(group.category)}
                      art={
                        <Artwork
                          src={null}
                          alt=""
                          seed={group.category}
                          category={group.category}
                          size="hero"
                          className="!rounded-none"
                        />
                      }
                    />
                    {group.items.map((business) => (
                      <BusinessShelfCard key={business.id} business={business} />
                    ))}
                  </Shelf>
                </section>
              );
            })}

            {comingSoon.length > 0 && (
              <section aria-labelledby="bk-pronto">
                <ShelfHeading
                  id="bk-pronto"
                  lead="Próximamente."
                  rest="Negocios que aún no reciben reservas aquí."
                />
                <Shelf label="Próximamente">
                  {comingSoon.map((business) => (
                    <BusinessShelfCard
                      key={business.id}
                      business={business}
                      context={CATEGORIES[business.category].label}
                    />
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
                  description="Publicar es gratis. Revisamos cada solicitud a mano."
                  actionLabel="Publica tu negocio"
                  art={<span className="bk-promo-art block h-full w-full" />}
                />
              </Shelf>
            </section>
          </div>
        ) : (
          /* Con filtros: resultados en cuadrícula */
          <section aria-label="Resultados">
            <ShelfHeading
              lead={selectedInfo ? `${selectedInfo.label}.` : "Resultados."}
              rest={
                <span aria-live="polite" className="tabular-nums">
                  {filteredBusinesses.length} {filteredBusinesses.length === 1 ? "resultado" : "resultados"}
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
                    icon={<CategoryIcon category={selectedCategory!} className="h-5 w-5" />}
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
                      context={selectedCategory ? undefined : CATEGORIES[business.category].label}
                      fluid
                    />
                  ))}
                </div>
              )}
            </Container>
          </section>
        )}
      </div>
    </div>
  );
}
