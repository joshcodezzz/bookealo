"use client";

import Link from "next/link";
import { OpeningRow } from "@/components/catalog/OpeningRow";
import { EXAMPLES } from "@/components/search/examples";
import type { LiveSearch } from "@/lib/client/use-search";
import type { ChipKey } from "@/lib/search/engine";

type ResultsProps = {
  search: LiveSearch;
  today: string;
  onDrop: (key: ChipKey) => void;
  /** Cuántas filas mostrar antes de mandar a la página completa */
  limit?: number;
  moreHref?: string;
  compact?: boolean;
};

/** Lo que se entendió, lo que hay que saber y las horas libres, en ese orden. */
export function Results({ search, today, onDrop, limit, moreHref, compact = false }: ResultsProps) {
  const { result, chips, thinking, assisted, intent } = search;
  if (!result || !intent) return null;
  const hits = limit ? result.hits.slice(0, limit) : result.hits;
  const seen = new Set<string>();
  const date = intent.days?.length === 1 ? intent.days[0] : null;

  return (
    <div>
      <div className="flex min-h-9 flex-wrap items-center gap-2">
        {chips.map((chip) => (
          <button key={chip.key} type="button" onClick={() => onDrop(chip.key)} aria-label={`Quitar «${chip.label}» de la búsqueda`} className="bk-tx num inline-flex h-9 items-center gap-1.5 rounded-full bg-raised pl-3.5 pr-2.5 text-[15px] font-medium hover:bg-raised2">
            {chip.label}
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 text-sub" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M7 7l10 10M17 7 7 17" />
            </svg>
          </button>
        ))}
        <p role="status" className="text-[15px] text-sub">
          {thinking ? <span className="thinking">Buscando con IA quién te resuelve eso</span> : assisted ? "Elegido con IA entre quienes están en Bookealo" : null}
        </p>
      </div>

      {(result.missing || result.notes.length > 0) && !thinking ? (
        <div className="mt-3 space-y-1 text-[16px]">
          {result.missing ? <p>Todavía no hay nadie de «{result.missing}» en Bookealo. Quizás te sirva alguien de lo mismo.</p> : null}
          {result.notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      ) : null}

      {hits.length ? (
        <ul className={`divide-y divide-line ${compact ? "mt-1" : "mt-4 border-y border-line"} ${thinking ? "opacity-60" : ""} transition-opacity`}>
          {hits.map((hit) => {
            const first = !seen.has(hit.business.id);
            seen.add(hit.business.id);
            return <OpeningRow key={hit.service.id} business={hit.business} service={hit.service} slots={hit.slots} today={today} date={date} compact={compact} morph={!compact && first} />;
          })}
        </ul>
      ) : !thinking ? (
        <div className="py-6 text-[17px]">
          <p className="wide font-semibold">No encontramos quién haga eso todavía.</p>
          <p className="mt-1 text-sub">Prueba diciendo qué necesitas y cuándo, por ejemplo «{EXAMPLES[0]}».</p>
        </div>
      ) : null}

      {moreHref && result.hits.length > hits.length ? (
        <Link href={moreHref} className="bk-ul mt-3 inline-block text-[16px] font-medium">
          Ver los {result.hits.length} resultados
        </Link>
      ) : null}
    </div>
  );
}
