"use client";

import Link from "next/link";
import { TicketCard } from "@/components/booking/TicketCard";
import { PageHeader } from "@/components/layout/PageHeader";
import { useSavedTickets } from "@/lib/client/guest";
import { useNow } from "@/lib/client/now";
import { calendarHref } from "@/lib/share";

/**
 * Respaldo de /reserva/<id>: si la base todavía no tiene `get_guest_booking` (migración
 * 20261222000100), se muestra lo que quedó guardado en el teléfono con el que se reservó.
 */
export function SavedTicketView({ id }: { id: string }) {
  const ticket = useSavedTickets().find((t) => t.id === id);
  if (!useNow()) return <div className="min-h-[60svh]" />;
  if (!ticket) {
    return <PageHeader title="Ábrela en el teléfono con el que reservaste" subtitle="Una reserva sin cuenta solo se puede ver en el mismo dispositivo donde se hizo." />;
  }
  return (
    <TicketCard cover={ticket.cover ?? null} start={ticket.start}>
      <h1 className="mt-5 border-t border-white/10 pt-5 text-[20px] font-semibold tracking-[-0.02em] text-[#f5f5f7]">{ticket.service}</h1>
      <p className="mt-1 text-[16px] leading-[1.5] text-[#86868b]">{ticket.demo ? `${ticket.business} es un negocio de demostración: la reserva es de prueba y nadie va a llegar.` : `${ticket.business} recibió tu solicitud. Si necesitas cambiarla o cancelarla, avísale al negocio.`}</p>
      <div className="mt-6 grid gap-3">
        {ticket.end ? (
          <a href={calendarHref({ title: `${ticket.service}, ${ticket.business}`, start: ticket.start, end: ticket.end, place: `${ticket.business}, Panamá`, note: "Reserva hecha en Bookealo" })} className="bk-cta h-12 text-[16px]">
            Agregar al calendario
          </a>
        ) : null}
        <Link href="/" className="bk-tx inline-flex h-12 items-center justify-center rounded-full border border-white/15 text-[16px] font-medium text-[#f5f5f7] hover:bg-white/[0.06]">
          Reservar otra cosa
        </Link>
      </div>
    </TicketCard>
  );
}
