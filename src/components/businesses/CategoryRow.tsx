"use client";

import { useState, type Ref } from "react";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { CATEGORIES, categoryCountLabel, type BusinessCategory } from "@/lib/categories";

/** Ley de Hick: a la vista solo cinco categorías; el resto va detrás de «Más». */
const VISIBLE = 5;

const LABEL = "mt-3 block text-[14px] font-semibold leading-[1.22] tracking-[-0.016em] text-[#f5f5f7]";
const COUNT = "mt-1 block text-[14px] leading-[1.33] text-[#86868b] tabular-nums";
const TILE = "grid h-[72px] w-[72px] place-items-center rounded-[22px] transition-[background-color,color,transform] duration-300 [transition-timing-function:cubic-bezier(0.23,1,0.32,1)] group-active:scale-[0.94] group-focus-visible:ring-2 group-focus-visible:ring-[#2997ff]";

type CategoryRowProps = {
  ref?: Ref<HTMLElement>;
  hidden: boolean;
  categories: BusinessCategory[];
  counts: Record<BusinessCategory, unknown[]>;
  selected: BusinessCategory | null;
  onPick: (category: BusinessCategory) => void;
};

/** Fila de categorías: un icono y su nombre, deslizable en pantallas pequeñas. */
export function CategoryRow({ ref, hidden, categories, counts, selected, onPick }: CategoryRowProps) {
  const [open, setOpen] = useState(false);
  // Si la elegida está entre las ocultas, la fila se muestra completa.
  const expanded = open || (selected !== null && categories.indexOf(selected) >= VISIBLE);
  const shown = expanded ? categories : categories.slice(0, VISIBLE);

  return (
    <nav ref={ref} aria-label="Categorías" hidden={hidden} className="bk-shelf-wrap bk-rise scroll-mt-16 pb-12 min-[900px]:pb-16" style={{ animationDelay: "160ms" }}>
      <div className="bk-shelf">
        <div className="bk-shelf-track bk-shelf-track--fill">
          {shown.map((category) => {
            const count = counts[category].length;
            const active = selected === category;
            return (
              <button
                key={category}
                type="button"
                aria-pressed={active}
                onClick={() => onPick(category)}
                className={`group flex cursor-pointer flex-col items-center text-center outline-none transition-opacity duration-300 ${count === 0 && !active ? "opacity-55 hover:opacity-100 focus-visible:opacity-100" : ""}`}
              >
                <span className={`${TILE} ${active ? "bg-[#0071e3] text-white" : "bg-[#1d1d1f] text-[#f5f5f7]/90 group-hover:bg-[#2c2c2e]"}`}>
                  <CategoryIcon category={category} className="h-8 w-8" />
                </span>
                <span className={LABEL}>{CATEGORIES[category].label}</span>
                <span className={COUNT}>{count > 0 ? categoryCountLabel(category, count) : "Pronto"}</span>
              </button>
            );
          })}
          {categories.length > VISIBLE && (
            <button type="button" aria-expanded={expanded} onClick={() => setOpen((v) => !v)} className="group flex cursor-pointer flex-col items-center text-center outline-none">
              <span className={`${TILE} border border-white/[0.14] text-[#f5f5f7]/90 group-hover:bg-[#1d1d1f]`}>
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                  {expanded ? <path d="M6 12h12" /> : <path d="M12 6v12M6 12h12" />}
                </svg>
              </span>
              <span className={LABEL}>{expanded ? "Menos" : "Más"}</span>
              <span className={COUNT}>{expanded ? "Ocultar" : `${categories.length - VISIBLE} categorías`}</span>
            </button>
          )}
        </div>
      </div>
    </nav>
  );
}
