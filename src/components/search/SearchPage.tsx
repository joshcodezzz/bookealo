"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { DemoNote } from "@/components/catalog/DemoNote";
import { OpeningRow } from "@/components/catalog/OpeningRow";
import { EXAMPLES } from "@/components/search/examples";
import { Results } from "@/components/search/Results";
import { SearchField } from "@/components/search/SearchField";
import { boardFrom, boardPreview } from "@/lib/board";
import type { Catalog } from "@/lib/catalog-types";
import { CATEGORIES, CATEGORY_ORDER } from "@/lib/categories";
import { useLiveCatalog } from "@/lib/client/catalog-store";
import { useSearch } from "@/lib/client/use-search";
import type { ChipKey } from "@/lib/search/engine";
import { momentAt } from "@/lib/when";

/** Página de búsqueda: la frase vive en la dirección, así se puede compartir y volver atrás. */
export function SearchPage({ catalog: initial }: { catalog: Catalog }) {
  const catalog = useLiveCatalog(initial);
  const params = useSearchParams();
  const fromUrl = params.get("q") ?? "";
  const [query, setQuery] = useState(fromUrl);
  const [seenUrl, setSeenUrl] = useState(fromUrl);
  const [drop, setDrop] = useState<ReadonlySet<ChipKey>>(new Set());
  if (fromUrl !== seenUrl) {
    // Atrás, adelante o un enlace nuevo: la dirección manda.
    setSeenUrl(fromUrl);
    setQuery(fromUrl);
    setDrop(new Set());
  }
  const search = useSearch(query, catalog, drop);
  const field = useRef<HTMLInputElement>(null);
  const { now, ready, businesses, busyIndex } = catalog;
  const moment = useMemo(() => momentAt(now * 1000), [now]);
  const board = useMemo(() => (ready ? boardFrom(businesses, moment, busyIndex, now, moment.date).slice(0, 8) : null), [ready, businesses, moment, busyIndex, now]);

  const preview = useMemo(() => (board ? [] : boardPreview(catalog, busyIndex, 8)), [board, catalog, busyIndex]);

  const write = (value: string) => {
    const url = value.trim() ? `/buscar?q=${encodeURIComponent(value.trim())}` : "/buscar";
    window.history.replaceState(null, "", url);
  };
  useEffect(() => {
    if (query.trim() === fromUrl.trim()) return;
    const timer = window.setTimeout(() => write(query), 500);
    return () => window.clearTimeout(timer);
  }, [query, fromUrl]);
  useEffect(() => {
    if (!fromUrl && window.matchMedia("(hover: hover)").matches) field.current?.focus();
    // Solo al abrir la página.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const type = (value: string) => {
    setQuery(value);
    setDrop(new Set());
  };

  return (
    <div className="wrap min-h-svh pb-20 pt-8 min-[900px]:pb-28 min-[900px]:pt-14">
      <h1 className="display text-[clamp(30px,4.4vw,56px)]">¿Qué necesitas?</h1>
      <div className="mt-5 max-w-[760px]">
        <SearchField ref={field} value={query} onChange={type} onSubmit={() => (write(query), field.current?.blur())} />
      </div>
      {search.result ? (
        <div className="mt-6">
          <Results search={search} today={moment.date} onDrop={(key) => setDrop(new Set([...drop, key]))} />
          <DemoNote businesses={search.result.hits.map((hit) => hit.business)} className="mt-5" />
        </div>
      ) : (
        <>
          <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-[17px]">
            {EXAMPLES.map((example) => (
              <li key={example}>
                <button type="button" onClick={() => type(example)} className="bk-ul min-h-10 text-left">
                  {example}
                </button>
              </li>
            ))}
          </ul>
          <nav aria-label="Categorías" className="mt-8 flex flex-wrap gap-2">
            {CATEGORY_ORDER.map((category) => (
              <Link key={category} href={`/categoria/${category}`} className="bk-tx inline-flex h-11 items-center rounded-full bg-raised px-5 text-[16px] font-medium hover:bg-raised2">
                {CATEGORIES[category].short}
              </Link>
            ))}
          </nav>
          <h2 className="display mt-14 text-[clamp(24px,3vw,36px)]">Lo próximo que hay libre</h2>
          <ul className="mt-5 divide-y divide-line border-y border-line">
            {(board ?? preview).map((row) => (
              <OpeningRow key={row.business.id} business={row.business} service={row.service} slots={row.slots} promoted={row.promoted} today={moment.date} date={moment.date} morph />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
