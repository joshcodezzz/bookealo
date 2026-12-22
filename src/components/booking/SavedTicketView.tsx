"use client";

import Link from "next/link";
import { SkyBand, calendarHref } from "@/components/booking/Ticket";
import { useSavedTickets } from "@/lib/client/guest";
import { useNow } from "@/lib/client/now";
import { momentAt } from "@/lib/when";

/**
 * Respaldo de /reserva/<id>: si la base todavía no tiene `get_guest_booking` (migración
 * 20261222000100), se muestra lo que quedó guardado en el teléfono con el que se reservó.
 */
export function SavedTicketView({ id }: { id: string }) {
  const ticket = useSavedTickets().find((t) => t.id === id);
  const ready = useNow() > 0;
  if (!ticket)
    return (
      <div className="wrap min-h-[60svh] pt-14">
        <h1 className="display text-[clamp(30px,4.4vw,52px)]">{ready ? "Ábrela en el teléfono con el que reservaste" : "Tu reserva"}</h1>
        {ready ? <p className="mt-4 max-w-[48ch] text-[18px] text-sub">Por ahora, una reserva sin cuenta solo se puede ver en el mismo dispositivo donde se hizo.</p> : null}
      </div>
    );
  const at = momentAt(ticket.start * 1000);
  return (
    <div className="mx-auto w-full max-w-[480px] px-5 pb-24 pt-8 min-[900px]:pt-14">
      <article className="overflow-hidden rounded-[22px] bg-panel ring-1 ring-line">
        <SkyBand minute={at.minute} date={at.date} tall />
        <div className="grid gap-2 p-6">
          <h1 className="wide text-[22px] font-semibold leading-snug">{ticket.service}</h1>
          <p className="text-[16px] text-sub">{ticket.business} recibió tu solicitud. Si necesitas cambiarla o cancelarla, avísale al negocio.</p>
          {ticket.end ? (
            <a href={calendarHref({ title: `${ticket.service}, ${ticket.business}`, start: ticket.start, end: ticket.end, place: `${ticket.business}, Panamá`, note: "Reserva hecha en Bookealo" })} className="bk-pill mt-4">
              Agregar al calendario
            </a>
          ) : null}
          <Link href="/buscar" className="bk-pill bk-pill-outline">
            Reservar otra cosa
          </Link>
        </div>
      </article>
    </div>
  );
}
