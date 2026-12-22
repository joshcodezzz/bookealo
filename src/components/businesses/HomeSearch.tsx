"use client";

import { useEffect, type FormEvent } from "react";
import { SearchIcon } from "@/components/ui/Icons";
import { focusSearch, setHomeFilters, type HomeFilters } from "@/lib/client/home-store";

const BOX = "h-[52px] w-full rounded-[14px] border border-white/[0.12] bg-[#1d1d1f] text-[17px] text-[#f5f5f7] outline-none transition duration-300 focus:border-[#0071e3] focus:shadow-[0_0_0_4px_rgba(0,113,227,0.25)]";

type HomeSearchProps = {
  filters: HomeFilters;
  zones: string[];
  onSubmit: () => void;
  /** Se va a escribir: buen momento para descargar el buscador */
  onReady: () => void;
};

/** Buscar por la necesidad, el día y la hora, y dos filtros que ayudan a cualquiera de las dos listas. */
export function HomeSearch({ filters, zones, onSubmit, onReady }: HomeSearchProps) {
  // «Buscar» en la barra del teléfono llega aquí desde otra página con #buscar.
  useEffect(() => {
    if (window.location.hash === "#buscar") focusSearch();
  }, []);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem("q") as HTMLInputElement;
    if (!input.value.trim()) return input.focus();
    // Cierra el teclado del teléfono para que se vean los resultados.
    input.blur();
    onSubmit();
  };

  return (
    <section aria-label="Buscar negocios" className="bk-rise pb-9 min-[900px]:pb-11" style={{ animationDelay: "80ms" }}>
      <div className="mx-auto w-full max-w-[1024px] px-6 min-[900px]:px-[22px]">
        <form role="search" onSubmit={submit} className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-0 flex-1 basis-full min-[720px]:basis-0">
            <input
              id="bk-buscar"
              type="search"
              name="q"
              value={filters.q}
              onChange={(event) => setHomeFilters({ q: event.target.value })}
              onFocus={onReady}
              placeholder="Ej.: plomero mañana a las 9"
              aria-label="¿Qué necesitas y cuándo?"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="search"
              maxLength={160}
              className={`${BOX} bk-search pl-4 pr-[60px] placeholder-[#86868b]`}
            />
            <button type="submit" aria-label="Buscar" className="bk-cta absolute right-1.5 top-1.5 h-10 w-10 !rounded-[10px]">
              <SearchIcon className="h-[18px] w-[18px]" />
            </button>
          </div>

          {zones.length > 1 && (
            <div className="relative min-w-[140px] flex-1 min-[720px]:w-[210px] min-[720px]:flex-none">
              <label htmlFor="bk-zona" className="sr-only">
                Zona
              </label>
              <select id="bk-zona" value={filters.zone ?? ""} onChange={(event) => setHomeFilters({ zone: event.target.value || null })} className={`${BOX} cursor-pointer appearance-none pl-3.5 pr-7 min-[720px]:pl-4 min-[720px]:pr-10`}>
                <option value="">Todo Panamá</option>
                {zones.map((zone) => (
                  <option key={zone} value={zone}>
                    {zone}
                  </option>
                ))}
              </select>
              <svg aria-hidden="true" viewBox="0 0 12 12" className="pointer-events-none absolute right-3 top-1/2 h-3 w-3 min-[720px]:right-4 -translate-y-1/2 text-[#86868b]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2.5 4.5 6 8l3.5-3.5" />
              </svg>
            </div>
          )}

          <button
            type="button"
            aria-pressed={filters.today}
            onClick={() => setHomeFilters({ today: !filters.today })}
            className={`bk-tx inline-flex h-[52px] grow cursor-pointer min-[340px]:grow-0 items-center justify-center gap-2 rounded-[14px] border px-3.5 text-[15px] font-medium min-[720px]:px-5 min-[900px]:text-[17px] ${
              filters.today ? "border-[#34c470] bg-[#34c470] text-[#0a2e18]" : "border-[#34c470]/40 bg-transparent text-[#34c470] hover:border-[#34c470]"
            }`}
          >
            <span aria-hidden="true" className={`h-2 w-2 rounded-full ${filters.today ? "bg-[#0a2e18]" : "bg-[#34c470]"}`} />
            Disponible hoy
          </button>
        </form>
      </div>
    </section>
  );
}
