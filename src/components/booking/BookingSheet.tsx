"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { createCustomerBookingAction, createGuestBookingAction } from "@/actions/bookings";
import { Perforation, SkyBand, calendarHref, whatsappHref } from "@/components/booking/Ticket";
import { EMPTY_CATALOG } from "@/lib/catalog-types";
import { closeBooking, type BookingTarget } from "@/lib/client/booking-store";
import { markBusy, refreshNow, useLiveCatalog } from "@/lib/client/catalog-store";
import { readGuest, saveGuest, saveTicket } from "@/lib/client/guest";
import { useSession } from "@/lib/client/session";
import { formatUSD } from "@/lib/currency";
import { slotsOn, type Slot } from "@/lib/slots";
import { dayLabel, dayPhrase, epochOf, formatDuration, formatMinute, minuteToClock, momentAt, nextDays } from "@/lib/when";

type Done = { id: string; price: number; start: number; end: number };

const FIELD = "h-[52px] w-full rounded-[12px] border border-line bg-panel px-4 text-[17px] text-ink placeholder:text-sub focus:border-ink focus:outline-none";

/** 61234567 → 6123-4567 mientras se escribe; lo demás se deja como está. */
function prettyPhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (/^\+|^00/.test(value.trim()) || digits.length > 8) return value;
  return digits.length > 4 ? `${digits.slice(0, 4)}-${digits.slice(4)}` : digits;
}

/**
 * Reservar en un paso. Se llega con la hora ya elegida: solo faltan nombre y teléfono (y si ya
 * reservaste antes en este dispositivo, ni eso). Al enviar, la misma hoja se vuelve el boleto.
 */
export function BookingSheet({ target }: { target: BookingTarget }) {
  const { business, service } = target;
  const router = useRouter();
  const pathname = usePathname();
  const { session } = useSession();
  const { busyIndex, now, ready } = useLiveCatalog(EMPTY_CATALOG);
  const dialog = useRef<HTMLDialogElement>(null);
  const ids = useId();

  const today = momentAt(now * 1000).date;
  const days = useMemo(() => nextDays(today), [today]);
  const [slot, setSlot] = useState<Slot | null>(target.slot);
  const [date, setDate] = useState<string | null>(target.slot?.date ?? null);
  const [picking, setPicking] = useState(!target.slot);
  const [name, setName] = useState(() => readGuest().name);
  const [phone, setPhone] = useState(() => readGuest().phone);
  const [trap, setTrap] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<Done | null>(null);

  const free = useMemo(() => new Map(days.map((d) => [d.date, slotsOn(service, d.date, busyIndex, now)])), [days, service, busyIndex, now]);
  const shownDate = date ?? days.find((d) => (free.get(d.date)?.length ?? 0) > 0)?.date ?? days[0].date;
  const options = free.get(shownDate) ?? [];

  const isCustomer = session?.role === "customer";
  const isStaff = session !== null && !isCustomer;

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (!element.open) element.showModal();
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
    };
  }, []);

  const close = () => {
    if (sending) return;
    const element = dialog.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return closeBooking();
    element.dataset.closing = "";
    window.setTimeout(closeBooking, 180);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!slot || sending) return;
    if (!isCustomer) {
      if (name.trim().length < 2) return setError("Escribe tu nombre para que el negocio sepa quién llega.");
      if (phone.replace(/\D/g, "").length < 7) return setError("Escribe tu teléfono completo, con sus 8 dígitos.");
    }
    setSending(true);
    setError(null);
    const input = { serviceId: service.id, dateStr: slot.date, startTime: minuteToClock(slot.minute) };
    const result = await (isCustomer ? createCustomerBookingAction(input) : createGuestBookingAction({ ...input, name, phone, website: trap })).catch(() => null);
    setSending(false);

    if (!result) return setError("No hay conexión. Revisa tu internet e inténtalo otra vez; no se reservó nada.");
    if (!result.ok) {
      if (result.code === "UNAUTHENTICATED") return router.push(`/login?next=${encodeURIComponent(pathname)}`);
      setError(result.error);
      if (result.code === "SLOT_TAKEN") {
        markBusy([service.id, epochOf(slot.date, slot.minute), epochOf(slot.date, slot.end)]);
        void refreshNow();
        setSlot(null);
        setPicking(true);
      }
      return;
    }

    const start = Math.floor(Date.parse(result.booking.start_time) / 1000);
    const end = Math.floor(Date.parse(result.booking.end_time) / 1000);
    markBusy([service.id, start, end]);
    if (!isCustomer) {
      saveGuest(name, phone);
      saveTicket({ id: result.booking.id, service: service.name, business: business.name, start, end });
    }
    setDone({ id: result.booking.id, price: result.booking.total_price ?? service.price, start, end });
    dialog.current?.scrollTo({ top: 0 });
  };

  const when = slot ? `${dayPhrase(slot.date, today)} a las ${formatMinute(slot.minute)}` : "";
  const place = [business.name, business.zone, "Panamá"].filter(Boolean).join(", ");
  const ticketUrl = done && !isCustomer ? `${window.location.origin}/reserva/${done.id}` : "";

  return (
    <dialog
      ref={dialog}
      aria-labelledby={`${ids}-title`}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === dialog.current) close();
      }}
      className="bk-dialog text-ink"
    >
      <div className="bk-dialog-panel bg-ground">
        <button type="button" onClick={close} aria-label="Cerrar" className="bk-tx absolute right-4 top-4 z-10 grid h-11 w-11 place-items-center rounded-full bg-black/25 text-white hover:bg-black/40">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>

        {slot || done ? (
          <SkyBand minute={slot?.minute ?? 720} date={slot?.date ?? null} tall={Boolean(done)}>
            {done ? null : (
              <button type="button" onClick={() => setPicking((v) => !v)} aria-expanded={picking} className="bk-hit mt-1 text-[15px] font-medium underline decoration-white/50 underline-offset-4 hover:decoration-white">
                {picking ? "Dejar esta hora" : "Cambiar hora"}
              </button>
            )}
          </SkyBand>
        ) : (
          <div className="px-6 pb-1 pt-16">
            <p className="display text-[32px]">Elige una hora</p>
          </div>
        )}

        {done && slot ? (
          <div className="bk-step pb-[calc(24px+var(--sab))]">
            <div className="px-6 pt-6" role="status">
              <h2 id={`${ids}-title`} className="wide text-[24px] font-semibold leading-tight">
                {business.demo ? "Listo, así se siente reservar" : "Solicitud enviada"}
              </h2>
              <p className="mt-2 text-[16px] text-sub">
                {business.demo
                  ? `${business.name} es un negocio de demostración: esta reserva es de prueba y nadie va a llegar.`
                  : `${business.name} la confirma y te avisa${isCustomer ? "" : ` al ${phone.trim()}`}.`}
              </p>
            </div>
            <div className="pt-4">
              <Perforation />
            </div>
            <div className="px-6">
              <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-3 pt-4 text-[16px]">
                <dt className="font-semibold">{service.name}</dt>
                <dd className="num text-right font-semibold">{formatUSD(done.price)}</dd>
                <dt className="text-sub">{business.name}</dt>
                <dd className="text-right text-sub">{business.zone}</dd>
                <dt className="text-sub">Dura {formatDuration(service.minutes)}</dt>
                <dd className="text-right text-sub">Pagas en el lugar</dd>
              </dl>
            </div>
            <div className="grid grid-cols-1 gap-2.5 px-6 pt-7 sm:grid-cols-2">
              <a href={calendarHref({ title: `${service.name}, ${business.name}`, start: done.start, end: done.end, place, note: ticketUrl || "Reserva hecha en Bookealo" })} className="bk-pill">
                Agregar al calendario
              </a>
              <a href={whatsappHref(`Reservé ${service.name} con ${business.name}, ${when}.${ticketUrl ? ` ${ticketUrl}` : ""}`)} target="_blank" rel="noopener noreferrer" className="bk-pill bk-pill-outline">
                Compartir por WhatsApp
              </a>
            </div>
            <p className="px-6 pt-5 text-[15px] text-sub">
              {isCustomer ? (
                <>
                  Puedes verla o cancelarla en{" "}
                  <Link href="/mis-reservas" onClick={closeBooking} className="bk-ul text-ink">
                    Mis reservas
                  </Link>
                  .
                </>
              ) : (
                <>
                  Para verla o cancelarla,{" "}
                  <Link href={`/reserva/${done.id}`} onClick={closeBooking} className="bk-ul text-ink">
                    abre tu reserva
                  </Link>
                  . También queda guardada en este teléfono.
                </>
              )}
            </p>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="pb-[calc(24px+var(--sab))]">
            <div className="flex items-start justify-between gap-5 px-6 pt-6">
              <div className="min-w-0">
                <h2 id={`${ids}-title`} className="wide text-[22px] font-semibold leading-tight">
                  {service.name}
                </h2>
                <p className="mt-1 text-[16px] text-sub">
                  {business.name}
                  {business.zone ? `, ${business.zone}` : ""}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="num wide text-[22px] font-semibold leading-tight">{formatUSD(service.price)}</p>
                <p className="mt-1 text-[16px] text-sub">{formatDuration(service.minutes)}</p>
              </div>
            </div>

            {picking && (
              <div className="bk-step pt-6">
                <div role="group" aria-label="Día" className="no-scrollbar flex gap-1.5 overflow-x-auto px-6 pb-1">
                  {days.map((day) => {
                    const count = free.get(day.date)?.length ?? 0;
                    const active = shownDate === day.date;
                    return (
                      <button
                        key={day.date}
                        type="button"
                        aria-pressed={active}
                        disabled={count === 0}
                        aria-label={`${day.label}${count === 0 ? ", sin horas libres" : ""}`}
                        onClick={() => {
                          setDate(day.date);
                          setError(null);
                        }}
                        className={`bk-tx num flex h-[62px] w-[54px] shrink-0 flex-col items-center justify-center rounded-[12px] text-[13px] disabled:opacity-35 ${active ? "bg-ink text-ground" : "bg-raised text-ink enabled:hover:bg-raised2"}`}
                      >
                        {day.weekday}
                        <strong className="text-[19px] font-semibold leading-tight">{day.day}</strong>
                      </button>
                    );
                  })}
                </div>
                <div role="group" aria-label={`Horas libres, ${dayLabel(shownDate, today)}`} className="grid grid-cols-3 gap-1.5 px-6 pt-4 sm:grid-cols-4">
                  {options.map((option) => {
                    const active = slot?.date === option.date && slot.minute === option.minute;
                    return (
                      <button
                        key={option.minute}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setSlot(option);
                          setPicking(false);
                          setError(null);
                        }}
                        className={`bk-tx num h-12 rounded-[12px] text-[15px] font-medium ${active ? "bg-ink text-ground" : "bg-raised hover:bg-raised2"}`}
                      >
                        {formatMinute(option.minute)}
                      </button>
                    );
                  })}
                </div>
                {options.length === 0 && <p className="px-6 pt-1 text-[16px] text-sub">{ready ? "No quedan horas libres en los próximos 14 días." : "Buscando horas libres…"}</p>}
              </div>
            )}

            {isStaff ? (
              <p className="mx-6 mt-6 rounded-[12px] bg-raised p-4 text-[15px]">Estás dentro con una cuenta de negocio. Para reservar, sal y hazlo como cliente o sin cuenta.</p>
            ) : (
              slot && (
                <div className="px-6 pt-6">
                  {isCustomer ? (
                    <p className="text-[16px] text-sub">Reservas como {session.name}.</p>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor={`${ids}-name`} className="mb-1.5 block text-[15px] font-medium">
                          Tu nombre
                        </label>
                        <input id={`${ids}-name`} name="name" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className={FIELD} />
                      </div>
                      <div>
                        <label htmlFor={`${ids}-phone`} className="mb-1.5 block text-[15px] font-medium">
                          WhatsApp o teléfono
                        </label>
                        <input id={`${ids}-phone`} name="tel" type="tel" inputMode="tel" autoComplete="tel-national" maxLength={20} placeholder="6000-0000" value={phone} onChange={(e) => setPhone(prettyPhone(e.target.value))} className={`${FIELD} num`} />
                      </div>
                      {/* Campo trampa para bots: oculto para personas y lectores de pantalla. */}
                      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                        <label htmlFor={`${ids}-site`}>Sitio web</label>
                        <input id={`${ids}-site`} name="website" tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} />
                      </div>
                    </div>
                  )}
                </div>
              )
            )}

            {error && (
              <p role="alert" className="mx-6 mt-4 rounded-[12px] bg-bad/[0.12] px-4 py-3 text-[15px] font-medium text-bad">
                {error}
              </p>
            )}

            {!isStaff && slot && (
              <div className="px-6 pt-5">
                <button type="submit" disabled={sending} className="bk-cta h-14 w-full text-[17px] disabled:opacity-60">
                  {sending ? "Reservando…" : `Reservar por ${formatUSD(service.price)}`}
                </button>
                <p className="mt-3 text-[14px] leading-normal text-sub">
                  {business.demo ? "Negocio de demostración: la reserva es de prueba. " : "Pagas en el lugar. "}
                  {business.policy ? `${business.policy} ` : ""}Al reservar aceptas los{" "}
                  <Link href="/terminos" onClick={closeBooking} className="bk-ul">
                    términos
                  </Link>{" "}
                  y la{" "}
                  <Link href="/privacidad" onClick={closeBooking} className="bk-ul">
                    privacidad
                  </Link>
                  .
                </p>
              </div>
            )}
          </form>
        )}
      </div>
    </dialog>
  );
}
