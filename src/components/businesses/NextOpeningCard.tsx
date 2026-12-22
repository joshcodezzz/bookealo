"use client";

import { SlotPill } from "@/components/booking/SlotPill";
import { Button } from "@/components/ui/Button";
import type { Catalog, CatalogBusiness } from "@/lib/catalog-types";
import { openBooking, warmBooking } from "@/lib/client/booking-store";
import { useLiveCatalog } from "@/lib/client/catalog-store";
import { useSession } from "@/lib/client/session";
import { formatUSD } from "@/lib/currency";
import { openingsFrom } from "@/lib/slots";
import { dayLabel, formatDuration, formatMinute, momentAt, saysDuration } from "@/lib/when";

/** Lo primero que se necesita saber: cuándo hay lugar y cuánto cuesta, con el botón para apartarlo. */
export function NextOpeningCard({ catalog: initial, business: snapshot, className = "" }: { catalog: Catalog; business: CatalogBusiness; className?: string }) {
  const { businesses, busyIndex, now, ready } = useLiveCatalog(initial);
  const { session } = useSession();
  const business = businesses.find((b) => b.id === snapshot.id) ?? snapshot;
  const moment = momentAt(now * 1000);
  const next = ready ? (openingsFrom([business], moment, busyIndex, now, { count: 3, maxDays: 14 })[0] ?? null) : undefined;
  const isStaff = session !== null && session.role !== "customer";

  if (next === null) {
    return (
      <div className={`rounded-[24px] border border-white/[0.12] bg-[#111113] p-6 min-[900px]:p-8 ${className}`}>
        <p className="text-[20px] font-semibold tracking-[-0.02em] text-[#f5f5f7]">No quedan horas libres en los próximos 14 días.</p>
        <p className="mt-1.5 text-[16px] text-[#86868b]">Vuelve pronto: si alguien cancela, la hora aparece aquí al momento.</p>
      </div>
    );
  }

  const service = next?.service ?? business.services[0];
  const slot = next?.slots[0];
  // Mientras se confirma la hora, el texto guarda su lugar para que nada salte.
  const pending = slot ? "" : "animate-pulse rounded-[10px] bg-white/[0.06] text-transparent select-none";

  return (
    <div role="group" aria-labelledby="bk-proxima-hora" aria-busy={!slot} className={`flex flex-wrap items-center justify-between gap-x-10 gap-y-5 rounded-[24px] border border-[#2997ff]/45 bg-[#111113] p-6 min-[900px]:p-8 ${className}`}>
      <div className="min-w-0">
        <p id="bk-proxima-hora" className="text-[14px] font-medium text-[#5be08f]">
          Próxima hora libre
        </p>
        <p className={`mt-2 w-fit text-[32px] font-semibold leading-[1.1] tracking-[-0.03em] text-[#f5f5f7] tabular-nums min-[900px]:text-[40px] ${pending}`}>
          {slot ? `${dayLabel(slot.date, moment.date)}, ${formatMinute(slot.minute)}` : "Hoy, 10:00 a. m."}
        </p>
        <p className="mt-2 text-[16px] text-[#f5f5f7]/80 min-[900px]:text-[17px]">
          {service.name}
          {saysDuration(service.name) ? "" : `, ${formatDuration(service.minutes)}`}, <span className="font-semibold text-[#f5f5f7] tabular-nums">{formatUSD(service.price)}</span>
        </p>
      </div>
      {isStaff ? null : (
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:items-end">
          <Button size="lg" disabled={!slot} onPointerEnter={warmBooking} onClick={() => slot && openBooking({ business, service, slot })} className="w-full !text-[16px] sm:w-auto">
            Reservar esta hora
          </Button>
          <div className="flex min-h-10 items-center justify-center gap-2 sm:justify-end">
            {next?.slots.slice(1, slot?.date === moment.date ? 3 : 2).map((other) => <SlotPill key={`${other.date}-${other.minute}`} business={business} service={service} slot={other} today={moment.date} shownDate={slot?.date} />)}
          </div>
        </div>
      )}
    </div>
  );
}
