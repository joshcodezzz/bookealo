"use client";

import Link from "next/link";
import { ViewTransition } from "react";
import { Cover } from "@/components/catalog/Cover";
import { SlotPill, SlotSkeleton } from "@/components/catalog/SlotPill";
import type { CatalogBusiness, CatalogService } from "@/lib/catalog-types";
import { formatUSD } from "@/lib/currency";
import type { Slot } from "@/lib/slots";
import { dayDiff, dayLabel, formatDuration } from "@/lib/when";

type OpeningRowProps = {
  business: CatalogBusiness;
  service: CatalogService;
  /** null = todavía no se sabe qué horas hay */
  slots: Slot[] | null;
  today: string;
  /** Día que ya se ve en el título: en las horas de otro día se dice cuál es */
  date?: string | null;
  /** La foto se convierte en la portada al abrir el negocio. Solo una fila por negocio puede llevarlo. */
  morph?: boolean;
  promoted?: boolean;
  compact?: boolean;
};

/** «mañana», «sáb 26»: corto, para ir dentro de la píldora. */
function shortDay(date: string, today: string): string {
  const diff = dayDiff(today, date);
  if (diff === 0) return "hoy";
  if (diff === 1) return "mañana";
  const [weekday, day] = dayLabel(date, today).toLowerCase().split(" ");
  return `${weekday.slice(0, 3)} ${day}`;
}

/** Una fila del tablero: quién, qué, cuánto y las próximas horas que tiene libres. */
export function OpeningRow({ business, service, slots, today, date = null, morph = false, promoted = false, compact = false }: OpeningRowProps) {
  const href = `/negocios/${business.id}`;
  // El día se dice una vez, antes de las horas; dentro de una píldora solo si ahí cambia de día.
  const context = date ?? today;
  const lead = slots?.length && slots[0].date !== context ? shortDay(slots[0].date, today) : null;
  const picture = (
    <span className={`block shrink-0 overflow-hidden rounded-[10px] ${compact ? "h-14 w-14" : "h-[68px] w-[68px] min-[900px]:h-[76px] min-[900px]:w-[76px]"}`}>
      <Cover src={business.cover} category={business.category} alt="" sizes="96px" />
    </span>
  );
  return (
    <li className={`grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-3 ${compact ? "py-3" : "py-4 min-[900px]:grid-cols-[auto_1fr_auto_auto] min-[900px]:gap-x-6"}`}>
      <Link href={href} tabIndex={-1} aria-hidden="true">
        {morph ? (
          <ViewTransition name={`portada-${business.id}`} share="morph" default="none">
            {picture}
          </ViewTransition>
        ) : (
          picture
        )}
      </Link>
      <div className="min-w-0">
        <Link href={href} className={`wide block font-semibold leading-snug underline-offset-[0.2em] hover:underline ${compact ? "text-[16px]" : "text-[17px] min-[900px]:text-[19px]"}`}>
          {service.name}
        </Link>
        <p className="mt-0.5 truncate text-[15px] text-sub">
          {business.name}
          {business.zone ? `, ${business.zone}` : ""}
          {promoted ? <span className="ml-2 rounded-full border border-line2 px-2 py-px text-[13px] text-ink">Destacado</span> : null}
        </p>
      </div>
      <p className="num self-start pt-0.5 text-right min-[900px]:self-center min-[900px]:pt-0">
        <span className={`wide block font-semibold leading-snug ${compact ? "text-[16px]" : "text-[17px] min-[900px]:text-[19px]"}`}>{formatUSD(service.price)}</span>
        <span className="text-[15px] text-sub">{formatDuration(service.minutes)}</span>
      </p>
      <div className={`no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 ${compact ? "col-span-3 pl-[92px]" : "col-span-3 min-[900px]:col-span-1 min-[900px]:mx-0 min-[900px]:w-[416px] min-[900px]:px-0 min-[1100px]:w-[480px]"}`}>
        {slots === null ? (
          <SlotSkeleton />
        ) : slots.length ? (
          <>
            {lead ? <span className="num flex h-11 shrink-0 items-center pr-1 text-[15px] text-sub">{lead}</span> : null}
            {slots.map((slot, index) => (
              <SlotPill key={`${slot.date}-${slot.minute}`} business={business} service={service} slot={slot} today={today} day={index > 0 && slot.date !== slots[index - 1].date ? shortDay(slot.date, today) : null} />
            ))}
          </>
        ) : (
          <span className="flex h-11 items-center text-[15px] text-sub">Sin horas libres estas dos semanas</span>
        )}
      </div>
    </li>
  );
}
