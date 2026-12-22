"use client";

import { SkyDisc } from "@/components/sky/SkyDisc";
import { hourTone } from "@/lib/sky";
import { dayLabel, formatHour, formatMinute, type DayOption } from "@/lib/when";

export const RAIL_FROM = 360;
export const RAIL_TO = 1320;
const STEP = 30;
const MARKS = [360, 540, 720, 900, 1080, 1260];

/** Mientras no se sabe la fecha (primer dibujo) los tres botones ya ocupan su lugar. */
const WAITING: DayOption[] = ["Hoy", "Mañana", "Sábado"].map((label) => ({ date: "", weekday: "", day: 0, label }));

const TRACK = `linear-gradient(to right, ${Array.from({ length: 17 }, (_, i) => hourTone(RAIL_FROM + i * 60)).join(", ")})`;
const place = (minute: number) => ((Math.min(RAIL_TO, Math.max(RAIL_FROM, minute)) - RAIL_FROM) / (RAIL_TO - RAIL_FROM)) * 100;

type TimeRailProps = {
  /** Días que se ofrecen: hoy, mañana y el próximo sábado */
  days: DayOption[];
  date: string;
  minute: number;
  live: boolean;
  /** Cuántos tienen algo libre a esa hora; null mientras no se sabe */
  count: number | null;
  onChange: (date: string, minute: number) => void;
  onLive: () => void;
};

/**
 * La hora como un control: se arrastra y todo responde, el cielo y la lista de quién está libre.
 * Por debajo es un <input type="range">, así que también funciona con teclado y lector de pantalla.
 */
export function TimeRail({ days, date, minute, live, count, onChange, onLive }: TimeRailProps) {
  const at = place(minute);
  const today = days[0]?.date ?? date;
  const label = live ? "Ahora" : dayLabel(date, today);
  return (
    <div className="text-white">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <p className="flex items-baseline gap-3" aria-live="polite">
          <span className="display num text-[30px] min-[900px]:text-[38px]">{date ? formatMinute(minute) : "\u00a0"}</span>
          <span className="text-[16px] font-medium min-[900px]:text-[17px]">
            {label}
            {count === null || (live && count === 0) ? null : <span className="font-normal text-white/85">, {count === 0 ? "nadie a esta hora" : count === 1 ? "1 libre" : `${count} libres`}</span>}
          </span>
        </p>
        <div role="group" aria-label="Día" className="-mx-3.5 flex gap-1 max-[599px]:w-[calc(100%+28px)]">
          {!live && (
            <button type="button" onClick={onLive} className="bk-tx h-9 rounded-full px-3.5 text-[15px] font-medium hover:bg-white/15">
              Ahora
            </button>
          )}
          {(days.length ? days : WAITING).map((day) => {
            const active = !live && day.date === date;
            return (
              <button key={day.label.split(" ")[0]} type="button" disabled={!day.date} aria-pressed={active} onClick={() => onChange(day.date, minute)} className={`bk-tx h-9 rounded-full px-3.5 text-[15px] font-medium ${active ? "bg-white text-[#0a1330]" : "hover:bg-white/15"}`}>
                {day.label.replace(/ \d+$/, "")}
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative mt-4 h-11">
        <div aria-hidden="true" className="absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 rounded-full ring-1 ring-white/25" style={{ background: TRACK }} />
        <input
          type="range"
          min={RAIL_FROM}
          max={RAIL_TO}
          step={STEP}
          value={Math.round(Math.min(RAIL_TO, Math.max(RAIL_FROM, minute)) / STEP) * STEP}
          onChange={(event) => onChange(date || today, Number(event.target.value))}
          aria-label="Hora"
          aria-valuetext={`${label}, ${formatMinute(minute)}`}
          className="peer absolute inset-0 z-10 m-0 h-full w-full cursor-grab opacity-0 active:cursor-grabbing"
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-1/2 ${date ? "" : "opacity-0"} grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white shadow-[0_4px_18px_rgb(5_10_40/0.45)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-white`}
          style={{ left: `calc(${at}% + ${(0.5 - at / 100) * 44}px)` }}
        >
          <SkyDisc minute={minute} size={36} />
        </span>
      </div>
      <div aria-hidden="true" className="num relative mt-1 h-5 text-[13px] text-white/85">
        {MARKS.map((mark, index) => (
          <span key={mark} className={`absolute whitespace-nowrap -translate-x-1/2 first:translate-x-0 ${index % 2 ? "max-[599px]:hidden" : ""}`} style={{ left: `calc(${place(mark)}% + ${(0.5 - place(mark) / 100) * 44}px)` }}>
            {formatHour(mark)}
          </span>
        ))}
      </div>
    </div>
  );
}
