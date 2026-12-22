"use client";

import { SkyDisc } from "@/components/sky/SkyDisc";
import type { CatalogBusiness, CatalogService } from "@/lib/catalog-types";
import { openBooking, warmBooking } from "@/lib/client/booking-store";
import type { Slot } from "@/lib/slots";
import { dayPhrase, formatMinute } from "@/lib/when";

type SlotPillProps = {
  business: CatalogBusiness;
  service: CatalogService;
  slot: Slot;
  /** Fecha de hoy, para decir «mañana» en la etiqueta que leen los lectores de pantalla */
  today: string;
  /** Muestra también el día cuando no es el que ya se ve en el título */
  day?: string | null;
};

/** Una hora libre. Tocarla abre la reserva con todo elegido: no hay pasos intermedios. */
export function SlotPill({ business, service, slot, today, day = null }: SlotPillProps) {
  return (
    <button
      type="button"
      onClick={() => openBooking({ business, service, slot })}
      onPointerEnter={warmBooking}
      onFocus={warmBooking}
      aria-label={`Reservar ${service.name} en ${business.name}, ${dayPhrase(slot.date, today)} a las ${formatMinute(slot.minute)}`}
      className="bk-tx group/pill num inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-line bg-panel pl-2 pr-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-ink hover:text-ground"
    >
      <SkyDisc minute={slot.minute} size={26} />
      <span>
        {day ? <span className="mr-1 text-sub group-hover/pill:text-ground/70">{day}</span> : null}
        {formatMinute(slot.minute)}
      </span>
    </button>
  );
}

export function SlotSkeleton({ count = 3 }: { count?: number }) {
  return (
    <span aria-hidden="true" className="flex gap-2">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="h-11 w-[118px] animate-pulse rounded-full bg-raised" />
      ))}
    </span>
  );
}
