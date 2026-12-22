"use client";

import { useEffect, useMemo, useState } from "react";
import { DayStrip } from "@/components/booking/DayStrip";
import { SlotPill, SlotSkeleton } from "@/components/booking/SlotPill";
import { CalendarIcon } from "@/components/ui/Icons";
import { EmptyState } from "@/components/ui/States";
import type { Catalog, CatalogBusiness } from "@/lib/catalog-types";
import { openBooking } from "@/lib/client/booking-store";
import { useLiveCatalog } from "@/lib/client/catalog-store";
import { useSession } from "@/lib/client/session";
import { formatUSD } from "@/lib/currency";
import { nextSlots, slotsOn } from "@/lib/slots";
import { serviceFacts } from "@/lib/service-facts";
import { clockToMinute, dayPhrase, momentAt, nextDays } from "@/lib/when";

/** Horas que se muestran por servicio antes de «N más». */
const FIRST = 6;

/** La agenda del negocio: se elige el día arriba y se toca la hora en el servicio. */
export function BusinessServicesSection({ catalog: initial, business: snapshot }: { catalog: Catalog; business: CatalogBusiness }) {
  const { businesses, busyIndex, now, ready } = useLiveCatalog(initial);
  const { session } = useSession();
  const business = businesses.find((b) => b.id === snapshot.id) ?? snapshot;
  const moment = useMemo(() => momentAt(now * 1000), [now]);
  const today = now ? moment.date : "";
  const days = useMemo(() => (today ? nextDays(today) : []), [today]);
  const byDay = useMemo(() => new Map(days.map((d) => [d.date, new Map(business.services.map((s) => [s.id, slotsOn(s, d.date, busyIndex, now)]))])), [days, business.services, busyIndex, now]);
  const has = (date: string) => [...(byDay.get(date)?.values() ?? [])].some((slots) => slots.length > 0);

  const [picked, setPicked] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const date = picked ?? days.find((d) => has(d.date))?.date ?? today;
  const isStaff = session !== null && session.role !== "customer";

  // Enlaces directos: /negocios/<id>?reservar=<servicio>&fecha=AAAA-MM-DD&hora=HH:MM (también al volver de iniciar sesión).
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

  if (business.services.length === 0) {
    return <EmptyState icon={<CalendarIcon className="h-5 w-5" />} title="No hay servicios activos en este momento" description="Este negocio aún no tiene servicios habilitados para reservar." />;
  }

  return (
    <section aria-labelledby="bk-servicios">
      {isStaff && <p className="mb-8 rounded-[16px] border border-[#ffa530]/25 bg-[rgba(255,159,10,0.1)] px-5 py-3.5 text-[15px] text-[#ffa530]">Entraste con una cuenta de negocio: puedes ver las horas, pero para reservar hace falta una cuenta de cliente.</p>}
      <h2 id="bk-servicios" className="text-[30px] font-semibold leading-[1.1] tracking-[-0.03em] text-[#f5f5f7] min-[900px]:text-[44px]">
        Elige tu hora. <span className="text-[#86868b]">{business.services.length === 1 ? "Un servicio." : `${business.services.length} servicios.`}</span>
      </h2>

      <div className="pt-6 min-[900px]:pt-8">
        <DayStrip days={ready ? days : []} value={date} open={has} onChange={setPicked} bleed={false} />
      </div>

      <ul className="mt-6 border-t border-white/10">
        {business.services.map((service) => {
          const slots = ready ? (byDay.get(date)?.get(service.id) ?? []) : null;
          // Por una o dos horas de más no vale la pena un «ver más».
          const open = expanded.has(service.id) || (slots?.length ?? 0) <= FIRST + 2;
          const facts = serviceFacts(business, service);
          const shown = slots ? (open ? slots : slots.slice(0, FIRST)) : [];
          const later = slots?.length === 0 ? nextSlots(service, moment, busyIndex, now, 1)[0] : undefined;
          return (
            <li key={service.id} className="border-b border-white/10 py-6 min-[900px]:grid min-[900px]:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] min-[900px]:gap-10 min-[900px]:py-8">
              <div className="flex items-start justify-between gap-5">
                <div>
                  <h3 className="text-[20px] font-semibold leading-[1.2] tracking-[-0.02em] text-[#f5f5f7] min-[900px]:text-[24px]">{service.name}</h3>
                  {facts ? <p className="mt-1.5 text-[15px] text-[#86868b]">{facts}</p> : null}
                </div>
                <p className="shrink-0 text-[20px] font-semibold leading-[1.2] tracking-[-0.02em] text-[#f5f5f7] tabular-nums min-[900px]:text-[24px]">{formatUSD(service.price)}</p>
              </div>
              <div className="mt-4 flex flex-wrap content-start gap-2 min-[900px]:mt-0">
                {slots === null ? <SlotSkeleton count={3} /> : null}
                {shown.map((slot) => (
                  <SlotPill key={slot.minute} business={business} service={service} slot={slot} today={today} shownDate={date} />
                ))}
                {slots && !open ? (
                  <button type="button" onClick={() => setExpanded(new Set([...expanded, service.id]))} className="bk-tx h-10 cursor-pointer rounded-full px-3 text-[14px] font-medium text-[#86868b] tabular-nums hover:bg-white/[0.06] hover:text-[#f5f5f7]">
                    {slots.length - FIRST} más
                  </button>
                ) : null}
                {slots?.length === 0 ? (
                  <p className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-2 text-[15px] text-[#86868b]">
                    Sin horas libres {dayPhrase(date, today)}.{later ? <SlotPill business={business} service={service} slot={later} today={today} /> : null}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
