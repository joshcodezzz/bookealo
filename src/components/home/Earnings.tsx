"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { hourTone } from "@/lib/sky";
import { formatHour } from "@/lib/when";

const DAYS = ["L", "M", "M", "J", "V", "S", "D"];
const HOURS = Array.from({ length: 15 }, (_, i) => 7 + i);
const WEEKS = 4.33;

/** En qué orden se llena una semana de trabajo por cuenta propia: sábado, tardes y después el resto. */
const ORDER = (() => {
  const cells: [day: number, hour: number][] = [];
  const add = (days: number[], from: number, to: number) => {
    for (let hour = from; hour < to; hour += 1) for (const day of days) cells.push([day, hour]);
  };
  add([5], 9, 13);
  add([1, 3], 17, 20);
  add([5], 14, 18);
  add([0, 2, 4], 17, 20);
  add([6], 10, 14);
  add([0, 1, 2, 3, 4], 9, 12);
  add([0, 1, 2, 3, 4], 13, 17);
  return cells.map(([day, hour]) => `${day}-${hour}`);
})();

const MAX_HOURS = 40;
const money = (value: number) => `$${Math.round(value).toLocaleString("en-US")}`;

function Slider({ label, value, text, min, max, step = 1, onChange }: { label: string; value: number; text: string; min: number; max: number; step?: number; onChange: (value: number) => void }) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between text-[17px]">
        {label}
        <strong className="num wide text-[20px] font-semibold">{text}</strong>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} aria-valuetext={text} className="range mt-2 w-full" style={{ "--fill": `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties} />
    </label>
  );
}

/** Para quien trabaja por su cuenta: su semana se pinta sola y ve cuánto sería al mes. */
export function Earnings({ page = false }: { /** Dentro de /publicar: sin título propio y con el enlace a crear la cuenta */ page?: boolean }) {
  const [hours, setHours] = useState(14);
  const [price, setPrice] = useState(25);
  const on = useMemo(() => new Set(ORDER.slice(0, hours)), [hours]);
  const month = Math.round((hours * price * WEEKS) / 10) * 10;

  return (
    <section aria-label="Cuánto podrías ganar" className={page ? "" : "wrap pt-20 min-[900px]:pt-28"}>
      <div className="grid gap-x-16 gap-y-10 min-[900px]:grid-cols-[1fr_1.05fr] min-[900px]:items-center">
        <div>
          {page ? null : (
            <>
              <h2 className="display max-w-[14ch] text-[clamp(28px,4vw,52px)]">¿Trabajas por tu cuenta? Publica tus horas</h2>
              <p className="mt-5 max-w-[44ch] text-[18px] text-sub">Pones tu precio y las horas que quieres trabajar. La gente reserva sola, y tú dejas de contestar «¿cuánto cobras?» todo el día.</p>
            </>
          )}
          <p className={page ? "" : "mt-8"} aria-live="polite">
            <span className="display num block text-[clamp(48px,7vw,88px)]">{money(month)}</span>
            <span className="mt-2 block text-[17px] text-sub">
              al mes, si se llenan {hours} horas a la semana a {money(price)} la hora. Bookealo no te cobra comisión.
            </span>
          </p>
          <div className="mt-8 max-w-[440px] space-y-6">
            <Slider label="Horas a la semana" value={hours} text={String(hours)} min={2} max={MAX_HOURS} onChange={setHours} />
            <Slider label="Lo que cobras por hora" value={price} text={money(price)} min={8} max={80} onChange={setPrice} />
          </div>
          <Link href={page ? "/registro?next=%2Fpublicar" : "/publicar"} className="bk-pill mt-9">
            {page ? "Empezar gratis" : "Publicar mis horas gratis"}
          </Link>
        </div>

        <div aria-hidden="true" className="grid grid-cols-[34px_repeat(7,1fr)] gap-1 min-[900px]:gap-1.5">
          <span />
          {DAYS.map((day, index) => (
            <span key={index} className="pb-1 text-center text-[14px] text-sub">
              {day}
            </span>
          ))}
          {HOURS.map((hour) => (
            <div key={hour} className="contents">
              <span className="num self-center pr-1 text-right text-[12px] leading-none text-sub">{hour % 3 === 0 ? formatHour(hour * 60).replace(/\s/g, "").replace(/\./g, "") : ""}</span>
              {DAYS.map((_, day) => {
                const active = on.has(`${day}-${hour}`);
                return <span key={day} className="h-[22px] rounded-[5px] transition-colors duration-300 min-[900px]:h-[27px]" style={{ background: active ? hourTone(hour * 60) : "var(--raised)" }} />;
              })}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
