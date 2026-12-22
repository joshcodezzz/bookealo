"use client";

import type { CatalogBusiness, CatalogService } from "@/lib/catalog-types";
import { openBooking, warmBooking } from "@/lib/client/booking-store";
import type { Slot } from "@/lib/slots";
import { dayPhrase, formatMinute, shortDay } from "@/lib/when";

type SlotPillProps = {
  business: CatalogBusiness;
  service: CatalogService;
  slot: Slot;
  /** Fecha de hoy en Panamá */
  today: string;
  /** Fecha que ya se ve en el título o en el calendario: esas horas no repiten el día */
  shownDate?: string;
};

/** Una hora libre. Tocarla abre la reserva con todo elegido: no hay pasos intermedios. */
export function SlotPill({ business, service, slot, today, shownDate = today }: SlotPillProps) {
  const time = formatMinute(slot.minute);
  const label = slot.date === shownDate ? time : `${shortDay(slot.date, today)} ${time}`;
  return (
    <button
      type="button"
      onClick={() => openBooking({ business, service, slot })}
      onPointerEnter={warmBooking}
      onFocus={warmBooking}
      aria-label={`${label}, reservar ${service.name} en ${business.name} ${dayPhrase(slot.date, today)}`}
      className="bk-slot z-[1]"
    >
      {label}
    </button>
  );
}

/** Ocupa el lugar de las horas mientras se sabe cuáles están libres. */
export function SlotSkeleton({ count = 2 }: { count?: number }) {
  return (
    <span aria-hidden="true" className="flex gap-2">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="block h-10 w-[92px] animate-pulse rounded-full bg-white/[0.06]" />
      ))}
    </span>
  );
}
