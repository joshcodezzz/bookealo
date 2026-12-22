"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { cancelGuestBookingAction } from "@/actions/guest-ticket";
import { TicketCard } from "@/components/booking/TicketCard";
import { BookingStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmModal } from "@/components/ui/Modal";
import { forgetTicket } from "@/lib/client/guest";
import { useNow } from "@/lib/client/now";
import { formatUSD } from "@/lib/currency";
import { calendarHref, whatsappHref } from "@/lib/share";
import { dayPhrase, formatDuration, formatMinute, momentAt } from "@/lib/when";

export type GuestBooking = {
  id: string;
  status: "pending" | "confirmed" | "cancelled";
  start: number;
  end: number;
  price: number;
  guest: string;
  service: string;
  serviceId: string;
  business: { id: string; name: string; zone: string | null; phone: string | null; maps: string | null; policy: string | null; demo: boolean };
};

const STATUS_TEXT: Record<GuestBooking["status"], (business: string) => string> = {
  pending: (b) => `${b} recibió tu solicitud. Cuando la confirme, aquí va a decir «Confirmada».`,
  confirmed: (b) => `${b} te espera.`,
  cancelled: () => "La hora quedó libre para otra persona.",
};

const OUTLINE = "bk-tx inline-flex h-12 items-center justify-center rounded-full border border-white/15 text-[16px] font-medium text-[#f5f5f7] hover:bg-white/[0.06]";

/** La reserva hecha sin cuenta: se abre con su enlace, y desde aquí se cancela. */
export function GuestTicket({ booking, cover }: { booking: GuestBooking; cover: string }) {
  const now = useNow();
  const [status, setStatus] = useState(booking.status);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const at = momentAt(booking.start * 1000);
  const today = momentAt((now || booking.start) * 1000).date;
  const { business } = booking;
  const upcoming = now === 0 || booking.start > now;

  const cancel = () =>
    start(async () => {
      const result = await cancelGuestBookingAction(booking.id);
      setAsking(false);
      if (!result.ok) return setError(result.error);
      setStatus("cancelled");
      forgetTicket(booking.id);
    });

  return (
    <>
      <TicketCard cover={cover} start={booking.start} badge={<BookingStatusBadge status={status} />}>
        <p role="status" className="mt-4 text-[16px] leading-[1.5] text-[#86868b]">
          {business.demo && status !== "cancelled" ? `${business.name} es un negocio de demostración: la reserva es de prueba y nadie va a llegar.` : STATUS_TEXT[status](business.name)}
        </p>
        <h1 className="mt-5 border-t border-white/10 pt-5 text-[20px] font-semibold tracking-[-0.02em] text-[#f5f5f7]">{booking.service}</h1>
        <p className="mt-1 text-[16px] text-[#86868b]">
          <Link href={`/negocios/${business.id}`} className="bk-ul">
            {business.name}
          </Link>
          {business.zone ? `, ${business.zone}` : ""}
        </p>
        <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-[16px]">
          <dt className="text-[#86868b]">A nombre de</dt>
          <dd className="text-right text-[#f5f5f7]">{booking.guest || "Invitado"}</dd>
          <dt className="text-[#86868b]">Dura</dt>
          <dd className="text-right text-[#f5f5f7]">{formatDuration(Math.round((booking.end - booking.start) / 60))}</dd>
          <dt className="text-[#86868b]">{status === "cancelled" ? "Precio" : "Pagas en el lugar"}</dt>
          <dd className="text-right font-semibold text-[#f5f5f7] tabular-nums">{formatUSD(booking.price)}</dd>
        </dl>
        {business.policy ? <p className="mt-5 text-[15px] leading-[1.5] text-[#86868b]">{business.policy}</p> : null}

        <div className="mt-6 grid gap-3">
          {status === "cancelled" || !upcoming ? (
            <Link href={`/negocios/${business.id}`} className="bk-cta h-12 text-[16px]">
              Reservar otra hora
            </Link>
          ) : (
            <>
              <a href={calendarHref({ title: `${booking.service}, ${business.name}`, start: booking.start, end: booking.end, place: [business.name, business.zone, "Panamá"].filter(Boolean).join(", "), note: "Reserva hecha en Bookealo" })} className="bk-cta h-12 text-[16px]">
                Agregar al calendario
              </a>
              {business.phone && !business.demo ? (
                <a href={whatsappHref(`Hola, soy ${booking.guest}. Reservé ${booking.service} ${dayPhrase(at.date, today)} a las ${formatMinute(at.minute)} por Bookealo.`, business.phone)} target="_blank" rel="noopener noreferrer" className={OUTLINE}>
                  Escribirle al negocio
                </a>
              ) : null}
              <Button variant="ghost" onClick={() => setAsking(true)}>
                Cancelar la reserva
              </Button>
            </>
          )}
          {error ? (
            <p role="alert" className="text-[15px] text-[#ff6961]">
              {error}
            </p>
          ) : null}
        </div>
      </TicketCard>
      {status === "cancelled" ? null : <p className="mt-5 text-center text-[15px] text-[#86868b]">Guarda este enlace: es la llave de tu reserva.</p>}
      <ConfirmModal open={asking} onClose={() => setAsking(false)} onConfirm={cancel} loading={pending} title="¿Cancelar esta reserva?" description="La hora se libera al momento para otra persona." confirmLabel="Sí, cancelar" cancelLabel="Dejarla" />
    </>
  );
}
