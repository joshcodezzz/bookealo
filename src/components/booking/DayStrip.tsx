"use client";

import type { DayOption } from "@/lib/when";

type DayStripProps = {
  days: DayOption[];
  value: string;
  /** Si ese día queda alguna hora libre */
  open: (date: string) => boolean;
  onChange: (date: string) => void;
  /** Margen de la página o de la hoja que la contiene, para que la tira llegue al borde */
  bleed?: boolean;
};

const CELL = "w-[58px] shrink-0 rounded-[14px] border py-2.5 text-center";

/** Los próximos 14 días; los que no tienen horas libres quedan apagados. */
export function DayStrip({ days, value, open, onChange, bleed = true }: DayStripProps) {
  return (
    <div role="group" aria-label="Día" className={`no-scrollbar flex gap-2 overflow-x-auto pb-1 ${bleed ? "-mx-6 px-6" : "-mx-6 px-6 min-[900px]:mx-0 min-[900px]:px-0"}`}>
      {days.length === 0
        ? Array.from({ length: 14 }, (_, i) => <span key={i} aria-hidden="true" className={`${CELL} h-[68px] animate-pulse border-transparent bg-white/[0.06]`} />)
        : days.map((day) => {
            const active = value === day.date;
            const has = open(day.date);
            return (
              <button
                key={day.date}
                type="button"
                aria-pressed={active}
                aria-label={`${day.label}${has ? "" : ", sin horas libres"}`}
                onClick={() => onChange(day.date)}
                className={`bk-tx h-[68px] cursor-pointer ${CELL} ${active ? "border-transparent bg-[#f5f5f7] text-black" : "border-white/[0.09] bg-[#1a1a1c] text-[#86868b] hover:bg-[#222225] hover:text-[#f5f5f7]"} ${has || active ? "" : "opacity-45"}`}
              >
                <span className="block text-[14px] font-medium leading-[1.25] first-letter:uppercase">{day.weekday}</span>
                <strong className={`mt-0.5 block text-[19px] font-semibold leading-[1.25] tabular-nums ${active ? "text-black" : "text-[#f5f5f7]"}`}>{day.day}</strong>
              </button>
            );
          })}
    </div>
  );
}
