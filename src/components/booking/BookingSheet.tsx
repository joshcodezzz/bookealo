"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { createCustomerBookingAction, createGuestBookingAction } from "@/actions/bookings";
import { DayStrip } from "@/components/booking/DayStrip";
import { BookingStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { CheckIcon } from "@/components/ui/Icons";
import { Sheet } from "@/components/ui/Sheet";
import { EMPTY_CATALOG } from "@/lib/catalog-types";
import { closeBooking, type BookingTarget } from "@/lib/client/booking-store";
import { markBusy, refreshNow, useLiveCatalog } from "@/lib/client/catalog-store";
import { readGuest, saveGuest, saveTicket } from "@/lib/client/guest";
import { useSession } from "@/lib/client/session";
import { formatUSD } from "@/lib/currency";
import { serviceFacts } from "@/lib/service-facts";
import { calendarHref, whatsappHref } from "@/lib/share";
import { slotsOn, type Slot } from "@/lib/slots";
import { dayLabel, dayPhrase, epochOf, formatMinute, longDate, minuteToClock, momentAt, nextDays } from "@/lib/when";

type Done = { id: string; price: number; start: number; end: number; slot: Slot };

const FIELD = "h-12 w-full rounded-[14px] border border-white/[0.09] bg-[#1a1a1c] px-4 text-[16px] text-[#f5f5f7] placeholder-[#86868b] outline-none focus:border-white/25";
const LABEL = "mb-1.5 block text-[14px] font-medium text-[#f5f5f7]/80";

/** 61234567 → 6123-4567 mientras se escribe; un número de otro país se deja como está. */
function prettyPhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (/^\+|^00/.test(value.trim()) || digits.length > 8) return value;
  return digits.length > 4 ? `${digits.slice(0, 4)}-${digits.slice(4)}` : digits;
}

/**
 * Reservar en un paso. Se llega con la hora ya elegida: solo faltan nombre y teléfono (y si ya se
 * reservó antes en este dispositivo, ni eso). Al terminar, la misma hoja muestra la reserva.
 */
export function BookingSheet({ target }: { target: BookingTarget }) {
  const { business, service } = target;
  const router = useRouter();
  const pathname = usePathname();
  const { session } = useSession();
  const { busyIndex, now, ready } = useLiveCatalog(EMPTY_CATALOG);
  const ids = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);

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

  // Con teclado y ratón se empieza escribiendo. En el teléfono no: el teclado taparía el resumen.
  useEffect(() => {
    if (target.slot && !nameRef.current?.value && window.matchMedia("(pointer: fine)").matches) nameRef.current?.focus();
  }, [target.slot]);

  useEffect(() => {
    if (done) doneRef.current?.parentElement?.scrollTo({ top: 0 });
  }, [done]);

  const close = () => {
    if (!sending) closeBooking();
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
      setError(result.code === "SLOT_TAKEN" ? "Esa hora se acaba de ocupar. Elige otra." : result.error);
      if (result.code === "SLOT_TAKEN") {
        // Alguien la tomó primero: se tapa esa hora y se muestran las demás del mismo día.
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
      saveTicket({ id: result.booking.id, service: service.name, business: business.name, cover: business.cover, demo: business.demo, start, end });
    }
    setDone({ id: result.booking.id, price: result.booking.total_price ?? service.price, start, end, slot });
  };

  const facts = serviceFacts(business, service);
  const alert = error && (
    <p role="alert" className="rounded-[14px] border border-[#ff6961]/30 bg-[rgba(255,69,58,0.14)] px-4 py-3 text-[15px] font-medium text-[#ff6961]">
      {error}
    </p>
  );

  if (done) {
    const when = `${dayPhrase(done.slot.date, today)} a las ${formatMinute(done.slot.minute)}`;
    const place = [business.name, business.zone, "Panamá"].filter(Boolean).join(", ");
    const origin = window.location.origin;
    return (
      <Sheet open trapFocus onClose={close} title={business.demo ? "Listo, así se siente reservar" : "Solicitud enviada"} subtitle={business.name}>
        <div ref={doneRef} className="bk-step space-y-6 pt-6">
          <div className="flex items-center gap-4">
            <span className="bk-check-pop grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#34c470] text-[#0a2e18]">
              <CheckIcon className="bk-check-draw h-6 w-6" />
            </span>
            <p role="status" className="text-[16px] leading-[1.45] text-[#f5f5f7]/85">
              {business.demo
                ? "Es un negocio de demostración: la reserva es de prueba y nadie va a llegar."
                : `${business.name} la confirma y te avisa${isCustomer ? "" : ` al ${phone.trim()}`}. Pagas en el lugar.`}
            </p>
          </div>

          <dl className="rounded-[20px] border border-white/[0.09] bg-[#161618] p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <dt className="sr-only">Cuándo</dt>
                <dd className="text-[24px] font-semibold leading-[1.15] tracking-[-0.025em] text-[#f5f5f7] tabular-nums">{formatMinute(done.slot.minute)}</dd>
                <dd className="mt-1 text-[16px] text-[#f5f5f7]/85">{longDate(done.slot.date)}</dd>
              </div>
              <BookingStatusBadge status="pending" />
            </div>
            <div className="mt-4 flex items-end justify-between gap-4 border-t border-white/[0.09] pt-4 text-[16px]">
              <div>
                <dt className="sr-only">Qué</dt>
                <dd className="font-medium text-[#f5f5f7]">{service.name}</dd>
                <dd className="mt-0.5 text-[15px] text-[#86868b]">
                  {[facts, business.zone ?? "Panamá"].filter(Boolean).join(", ")}
                </dd>
              </div>
              <div className="shrink-0 text-right">
                <dt className="sr-only">Precio</dt>
                <dd className="text-[17px] font-semibold text-[#f5f5f7] tabular-nums">{formatUSD(done.price)}</dd>
              </div>
            </div>
          </dl>

          <div className="grid gap-3">
            <a
              href={calendarHref({ title: `${service.name}, ${business.name}`, start: done.start, end: done.end, place, note: isCustomer ? `Reserva hecha en Bookealo: ${origin}/mis-reservas` : `Reserva hecha en Bookealo: ${origin}/reserva/${done.id}` })}
              className="bk-cta h-12 px-6 text-[16px]"
            >
              Agregar al calendario
            </a>
            <a
              href={whatsappHref(`Reservé ${service.name} con ${business.name}, ${when} ${origin}/negocios/${business.id}`)}
              target="_blank"
              rel="noopener noreferrer"
              className="bk-tx inline-flex h-12 items-center justify-center rounded-full border border-white/15 px-6 text-[16px] font-medium text-[#f5f5f7] hover:bg-white/[0.06]"
            >
              Compartir por WhatsApp
            </a>
          </div>

          <p className="text-[15px] leading-[1.5] text-[#86868b]">
            La encuentras cuando quieras en{" "}
            <Link href="/mis-reservas" onClick={closeBooking} className="bk-ul font-medium">
              {isCustomer ? "Mis reservas" : "Reservas"}
            </Link>
            {isCustomer ? ", y desde ahí la puedes cancelar." : ", desde este mismo dispositivo."}
            {!isCustomer && !business.demo && (business.phone ? ` Si necesitas cambiarla, avísale al ${business.phone}.` : " Si necesitas cambiarla, avísale al negocio.")}
          </p>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet open trapFocus onClose={close} title={service.name} subtitle={[business.name, business.zone].filter(Boolean).join(", ")}>
      <form onSubmit={submit} noValidate className="space-y-5 pt-5">
        <div className="rounded-[20px] border border-white/[0.09] bg-[#161618] p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[24px] font-semibold leading-[1.15] tracking-[-0.025em] text-[#f5f5f7] tabular-nums">{slot ? `${dayLabel(slot.date, today)}, ${formatMinute(slot.minute)}` : "Elige una hora"}</p>
              <p className="mt-1.5 text-[15px] text-[#86868b] tabular-nums">
                {[facts, slot ? `hasta las ${formatMinute(slot.end)}` : null].filter(Boolean).join(", ").replace(/^./, (first) => first.toUpperCase())}
              </p>
            </div>
            <p className="shrink-0 text-[24px] font-semibold leading-[1.15] tracking-[-0.025em] text-[#f5f5f7] tabular-nums">{formatUSD(service.price)}</p>
          </div>
          {slot && (
            <button type="button" onClick={() => setPicking((v) => !v)} aria-expanded={picking} className="bk-hit mt-3 cursor-pointer text-[15px] font-medium text-[#2997ff] hover:underline">
              {picking ? "Dejar esta hora" : "Cambiar día u hora"}
            </button>
          )}
        </div>

        {/* Si la hora se ocupó, el aviso va antes de las que quedan. */}
        {!slot && alert}

        {picking && (
          <div className="bk-step space-y-4">
            <DayStrip
              days={days}
              value={shownDate}
              open={(d) => (free.get(d)?.length ?? 0) > 0}
              onChange={(d) => {
                setDate(d);
                setError(null);
              }}
            />
            {options.length > 0 ? (
              <div role="group" aria-label={`Horas libres, ${dayLabel(shownDate, today)}`} className="grid grid-cols-3 gap-2">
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
                      className={`bk-tx h-12 cursor-pointer rounded-[12px] border text-[15px] font-medium tabular-nums ${active ? "border-transparent bg-[#0071e3] text-white" : "border-white/[0.09] bg-[#1a1a1c] text-[#f5f5f7] hover:border-white/20 hover:bg-[#222225]"}`}
                    >
                      {formatMinute(option.minute)}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-[15px] text-[#86868b]">{ready ? `No quedan horas libres ${dayPhrase(shownDate, today)}. Prueba con otro día.` : "Buscando horas libres…"}</p>
            )}
          </div>
        )}

        {isStaff ? (
          <p className="rounded-[16px] border border-[#ffa530]/25 bg-[rgba(255,159,10,0.1)] px-5 py-3.5 text-[15px] text-[#ffa530]">Entraste con una cuenta de negocio. Para reservar, usa una cuenta de cliente o reserva sin cuenta.</p>
        ) : slot ? (
          isCustomer ? (
            <p className="text-[15px] text-[#86868b]">Reservas como {session.name}.</p>
          ) : (
            <div className="grid gap-4 min-[560px]:grid-cols-2">
              <div>
                <label htmlFor={`${ids}-name`} className={LABEL}>
                  Tu nombre
                </label>
                <input ref={nameRef} id={`${ids}-name`} name="name" autoComplete="name" autoCapitalize="words" enterKeyHint="next" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className={FIELD} />
              </div>
              <div>
                <label htmlFor={`${ids}-phone`} className={LABEL}>
                  WhatsApp o teléfono
                </label>
                <input id={`${ids}-phone`} name="tel" type="tel" inputMode="tel" autoComplete="tel-national" enterKeyHint="done" maxLength={20} placeholder="6000-0000" value={phone} onChange={(e) => setPhone(prettyPhone(e.target.value))} className={`${FIELD} tabular-nums`} />
              </div>
              {/* Campo trampa para bots: oculto para personas y lectores de pantalla. */}
              <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                <label htmlFor={`${ids}-site`}>Sitio web</label>
                <input id={`${ids}-site`} name="website" tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} />
              </div>
            </div>
          )
        ) : null}

        {slot && alert}

        {!isStaff && slot && (
          <>
            <Button type="submit" size="lg" fullWidth loading={sending} className="!h-[52px] !text-[17px]">
              {sending ? "Reservando…" : `Reservar por ${formatUSD(service.price)}`}
            </Button>
            <div className="space-y-3 text-[14px] leading-[1.5] text-[#86868b]">
              <p>
                {business.demo ? "Negocio de demostración: la reserva es de prueba." : "Pagas en el lugar. El negocio confirma tu solicitud."}
                {business.policy ? ` ${business.policy}` : ""} Al reservar aceptas los{" "}
                <Link href="/terminos" onClick={closeBooking} className="bk-ul">
                  términos
                </Link>{" "}
                y la{" "}
                <Link href="/privacidad" onClick={closeBooking} className="bk-ul">
                  privacidad
                </Link>
                .
              </p>
              {!isCustomer && (
                <p>
                  ¿Ya tienes cuenta?{" "}
                  <Link href={`/login?next=${encodeURIComponent(`/negocios/${business.id}?reservar=${service.id}&fecha=${slot.date}&hora=${minuteToClock(slot.minute)}`)}`} onClick={closeBooking} className="bk-ul">
                    Inicia sesión
                  </Link>
                </p>
              )}
            </div>
          </>
        )}
      </form>
    </Sheet>
  );
}
