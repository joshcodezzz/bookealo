"use client";

import { useEffect, useMemo, useState } from "react";
import { SlotPill, SlotSkeleton } from "@/components/catalog/SlotPill";
import type { Catalog, CatalogBusiness } from "@/lib/catalog-types";
import { openBooking } from "@/lib/client/booking-store";
import { useLiveCatalog } from "@/lib/client/catalog-store";
import { formatUSD } from "@/lib/currency";
import { slotsOn } from "@/lib/slots";
import { clockToMinute, dayPhrase, formatDuration, momentAt, nextDays } from "@/lib/when";

const FIRST = 6;

/** Tira de los próximos 14 días; los que no tienen horas libres quedan apagados. */
/** Mientras no se sabe la fecha, los botones ya ocupan su lugar. */
const PLACEHOLDER_DAYS = Array.from({ length: 14 }, (_, i) => i);

export function DayStrip({ days, value, open, onChange }: { days: { date: string; weekday: string; day: number; label: string }[]; value: string; open: (date: string) => boolean; onChange: (date: string) => void }) {
  return (
    <div role="group" aria-label="Día" className="no-scrollbar -mx-5 flex gap-1.5 overflow-x-auto px-5 pb-1 min-[900px]:mx-0 min-[900px]:px-0">
      {days.length === 0 ? PLACEHOLDER_DAYS.map((i) => <span key={i} aria-hidden="true" className="h-[64px] w-[56px] shrink-0 rounded-[12px] bg-raised" />) : null}
      {days.map((day) => {
        const active = value === day.date;
        const has = open(day.date);
        return (
          <button
            key={day.date}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(day.date)}
            className={`bk-tx num relative flex h-[64px] w-[56px] shrink-0 flex-col items-center justify-center rounded-[12px] text-[14px] ${active ? "bg-ink text-ground" : has ? "bg-raised hover:bg-raised2" : "text-sub hover:bg-raised"}`}
          >
            {`${day.weekday} `}
            <strong className="text-[20px] font-semibold leading-tight">{day.day}</strong>
            {has ? null : <span className="sr-only">, sin horas libres</span>}
          </button>
        );
      })}
    </div>
  );
}

/** La agenda del negocio: se elige el día y se toca la hora. No hay formulario previo. */
export function Agenda({ catalog: initial, business: snapshot }: { catalog: Catalog; business: CatalogBusiness }) {
  const { businesses, busyIndex, now, ready } = useLiveCatalog(initial);
  const business = businesses.find((b) => b.id === snapshot.id) ?? snapshot;
  const today = now ? momentAt(now * 1000).date : "";
  const days = useMemo(() => (today ? nextDays(today) : []), [today]);
  const byDay = useMemo(() => new Map(days.map((d) => [d.date, business.services.map((service) => ({ service, slots: slotsOn(service, d.date, busyIndex, now) }))])), [days, business.services, busyIndex, now]);
  const has = (date: string) => byDay.get(date)?.some((entry) => entry.slots.length > 0) ?? false;
  const [picked, setPicked] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const date = picked ?? days.find((d) => has(d.date))?.date ?? today;

  // Enlaces directos: /negocios/<id>?reservar=<servicio>&fecha=AAAA-MM-DD&hora=HH:MM
  useEffect(() => {
    if (!ready) return;
    const params = new URLSearchParams(window.location.search);
    const service = business.services.find((s) => s.id === params.get("reservar"));
    if (!service) return;
    const minute = clockToMinute(params.get("hora") ?? "");
    const slot = slotsOn(service, params.get("fecha") ?? "", busyIndex, now).find((s) => s.minute === minute) ?? null;
    openBooking({ business, service, slot });
    window.history.replaceState(null, "", window.location.pathname);
    // Solo al llegar: después manda lo que la persona toque.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  return (
    <div>
      {ready && date ? (
        <DayStrip days={days} value={date} open={has} onChange={setPicked} />
      ) : (
        <div aria-hidden="true" className="flex gap-1.5 overflow-hidden pb-1">
          {PLACEHOLDER_DAYS.map((i) => (
            <span key={i} className="h-[64px] w-[56px] shrink-0 animate-pulse rounded-[12px] bg-raised" />
          ))}
        </div>
      )}
      <ul className="mt-5 divide-y divide-line border-y border-line">
        {business.services.map((service) => {
          const slots = ready ? (byDay.get(date)?.find((entry) => entry.service.id === service.id)?.slots ?? []) : null;
          const open = expanded.has(service.id);
          const shown = slots ? (open ? slots : slots.slice(0, FIRST)) : [];
          return (
            <li key={service.id} className="py-5">
              <div className="flex items-baseline justify-between gap-5">
                <h2 className="wide text-[19px] font-semibold leading-snug">{service.name}</h2>
                <p className="num wide shrink-0 text-[19px] font-semibold">{formatUSD(service.price)}</p>
              </div>
              <p className="mt-0.5 text-[15px] text-sub">
                {formatDuration(service.minutes)}
                {business.category === "deportes" ? (service.roofed ? ", techada" : ", al aire libre") : ""}
              </p>
              <div className="mt-3.5 flex flex-wrap gap-2">
                {slots === null ? <SlotSkeleton count={3} /> : null}
                {shown.map((slot) => (
                  <SlotPill key={slot.minute} business={business} service={service} slot={slot} today={today} />
                ))}
                {slots && slots.length > FIRST && !open ? (
                  <button type="button" onClick={() => setExpanded(new Set([...expanded, service.id]))} className="bk-tx num h-11 rounded-full px-4 text-[15px] font-medium text-sub hover:bg-raised hover:text-ink">
                    {slots.length - FIRST} más
                  </button>
                ) : null}
                {slots?.length === 0 ? <p className="flex h-11 items-center text-[15px] text-sub">Sin horas libres {dayPhrase(date, today)}</p> : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
