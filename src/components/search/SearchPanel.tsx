"use client";

import { useState } from "react";
import { Results } from "@/components/search/Results";
import type { LiveCatalog } from "@/lib/client/catalog-store";
import { useSearch } from "@/lib/client/use-search";
import type { ChipKey } from "@/lib/search/engine";

/** Resultados bajo la caja de la portada. Va aparte para que el buscador no pese en la primera carga. */
export function SearchPanel({ query, catalog, today, moreHref }: { query: string; catalog: LiveCatalog; today: string; moreHref: string }) {
  const [dropped, setDropped] = useState<{ query: string; keys: ReadonlySet<ChipKey> }>({ query, keys: new Set() });
  // Lo que se quitó vale para esa frase; al escribir otra cosa se empieza de cero.
  const keys = dropped.query === query ? dropped.keys : NONE;
  const search = useSearch(query, catalog, keys);
  return <Results search={search} today={today} compact limit={4} moreHref={moreHref} onDrop={(key) => setDropped({ query, keys: new Set([...keys, key]) })} />;
}

const NONE: ReadonlySet<ChipKey> = new Set();
