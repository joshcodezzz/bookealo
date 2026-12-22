"use client";

import Link from "next/link";
import { PageHeader } from "@/components/layout/PageHeader";
import { Artwork } from "@/components/ui/Artwork";
import { CalendarIcon } from "@/components/ui/Icons";
import { EmptyState } from "@/components/ui/States";
import { useSavedTickets } from "@/lib/client/guest";
import { useNow } from "@/lib/client/now";
import { dayLabel, formatMinute, momentAt } from "@/lib/when";

/** Lo reservado sin cuenta desde este dispositivo. Con cuenta, la lista viene de la base de datos. */
export function DeviceBookings() {
  const tickets = useSavedTickets();
  const now = useNow();
  const today = momentAt(now * 1000).date;

  return (
    <div>
      <PageHeader title="Tus reservas" subtitle="Lo que has reservado sin cuenta desde este dispositivo." />
      <div className="min-h-[346px]">
        {!now ? null : tickets.length === 0 ? (
          <EmptyState
            icon={<CalendarIcon className="h-5 w-5" />}
            title="Todavía no has reservado desde aquí"
            description="Cuando reserves, tu hora queda guardada en este dispositivo. No hace falta una cuenta."
            action={
              <Link href="/" className="bk-cta h-11 px-6 text-[15px]">
                Ver quién está libre
              </Link>
            }
          />
        ) : (
          <ul className="border-t border-white/10">
            {tickets.map((ticket) => {
              const at = momentAt(ticket.start * 1000);
              return (
                <li key={ticket.id} className="border-b border-white/10">
                  <Link href={`/reserva/${ticket.id}`} className="group flex items-center gap-4 py-5">
                    <Artwork src={ticket.cover} alt="" size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[17px] font-semibold tracking-[-0.015em] text-[#f5f5f7] tabular-nums">
                        {dayLabel(at.date, today)}, {formatMinute(at.minute)}
                      </span>
                      <span className="mt-0.5 block truncate text-[15px] text-[#86868b]">
                        {ticket.service}, {ticket.business}
                      </span>
                    </span>
                    <span className="bk-link text-[15px]">Ver</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <p className="mt-8 text-[15px] leading-[1.5] text-[#86868b]">
        ¿Reservaste con tu cuenta?{" "}
        <Link href="/login?next=%2Fmis-reservas" className="bk-ul">
          Inicia sesión
        </Link>{" "}
        para verlas y cancelarlas desde cualquier dispositivo.
      </p>
    </div>
  );
}
