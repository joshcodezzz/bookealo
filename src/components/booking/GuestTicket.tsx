"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { cancelGuestBookingAction } from "@/actions/guest-ticket";
import { Perforation, SkyBand, calendarHref, whatsappHref } from "@/components/booking/Ticket";
import { forgetTicket } from "@/lib/client/guest";
import { useNow } from "@/lib/client/now";
import { formatUSD } from "@/lib/currency";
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

const STATUS: Record<GuestBooking["status"], { title: string; text: (business: string) => string }> = {
  pending: { title: "Esperando que confirmen", text: (b) => `${b} recibió tu solicitud. Cuando la confirme, aquí va a decir «Confirmada».` },
  confirmed: { title: "Confirmada", text: (b) => `${b} te espera.` },
  cancelled: { title: "Cancelada", text: () => "La hora quedó libre para otra persona." },
};

/** La reserva hecha sin cuenta: se abre con su enlace, y desde aquí se cancela. */
export function GuestTicket({ booking }: { booking: GuestBooking }) {
  const now = useNow();
  const [status, setStatus] = useState(booking.status);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const at = momentAt(booking.start * 1000);
  const today = momentAt((now || booking.start) * 1000).date;
  const { business } = booking;
  const upcoming = now === 0 || booking.start > now;
  const message = STATUS[status];

  const cancel = () =>
    start(async () => {
      const result = await cancelGuestBookingAction(booking.id);
      if (!result.ok) return setError(result.error);
      setStatus("cancelled");
      setAsking(false);
      forgetTicket(booking.id);
    });

  return (
    <div className="mx-auto w-full max-w-[480px] px-5 pb-24 pt-8 min-[900px]:pt-14">
      <article className="overflow-hidden rounded-[22px] bg-panel ring-1 ring-line">
        <SkyBand minute={at.minute} date={at.date} tall />
        <div className="px-6 pt-6">
          <p role="status" className="wide text-[24px] font-semibold leading-tight">
            {message.title}
          </p>
          <p className="mt-2 text-[16px] text-sub">{business.demo && status !== "cancelled" ? `${business.name} es un negocio de demostración: la reserva es de prueba y nadie va a llegar.` : message.text(business.name)}</p>
        </div>
        <div className="pt-4">
          <Perforation />
        </div>
        <div className="px-6">
          <h1 className="wide pt-4 text-[20px] font-semibold leading-snug">{booking.service}</h1>
          <p className="mt-1 text-[16px] text-sub">
            <Link href={`/negocios/${business.id}`} className="bk-ul">
              {business.name}
            </Link>
            {business.zone ? `, ${business.zone}` : ""}
          </p>
          <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-[16px]">
            <dt className="text-sub">A nombre de</dt>
            <dd className="text-right">{booking.guest || "Invitado"}</dd>
            <dt className="text-sub">Dura</dt>
            <dd className="text-right">{formatDuration(Math.round((booking.end - booking.start) / 60))}</dd>
            <dt className="text-sub">{status === "cancelled" ? "Precio" : "Pagas en el lugar"}</dt>
            <dd className="num text-right font-semibold">{formatUSD(booking.price)}</dd>
          </dl>
          {business.policy ? <p className="mt-5 text-[15px] text-sub">{business.policy}</p> : null}
        </div>

        <div className="grid gap-2.5 p-6">
          {status === "cancelled" || !upcoming ? (
            <Link href={`/negocios/${business.id}`} className="bk-pill">
              Reservar otra hora
            </Link>
          ) : (
            <>
              <a href={calendarHref({ title: `${booking.service}, ${business.name}`, start: booking.start, end: booking.end, place: [business.name, business.zone, "Panamá"].filter(Boolean).join(", "), note: "Reserva hecha en Bookealo" })} className="bk-pill">
                Agregar al calendario
              </a>
              {business.phone && !business.demo ? (
                <a href={whatsappHref(`Hola, soy ${booking.guest}. Reservé ${booking.service} ${dayPhrase(at.date, today)} a las ${formatMinute(at.minute)} por Bookealo.`, business.phone)} target="_blank" rel="noopener noreferrer" className="bk-pill bk-pill-outline">
                  Escribirle al negocio
                </a>
              ) : null}
              {asking ? (
                <div className="bk-step mt-2 rounded-[14px] bg-raised p-4">
                  <p className="text-[16px] font-medium">¿Cancelar esta reserva? La hora se libera para otra persona.</p>
                  <div className="mt-3 flex gap-2">
                    <button type="button" onClick={cancel} disabled={pending} className="bk-cta h-11 flex-1 text-[16px] disabled:opacity-60">
                      {pending ? "Cancelando…" : "Sí, cancelar"}
                    </button>
                    <button type="button" onClick={() => setAsking(false)} className="bk-pill bk-pill-outline !min-h-11 flex-1">
                      Dejarla
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => setAsking(true)} className="min-h-11 text-[16px] text-sub underline underline-offset-4 hover:text-ink">
                  Cancelar la reserva
                </button>
              )}
              {error ? (
                <p role="alert" className="text-[15px] text-bad">
                  {error}
                </p>
              ) : null}
            </>
          )}
        </div>
      </article>
      {status === "cancelled" ? null : <p className="mt-5 text-center text-[15px] text-sub">Guarda este enlace: es la llave de tu reserva.</p>}
    </div>
  );
}
