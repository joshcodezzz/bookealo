"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { DemoNote } from "@/components/catalog/DemoNote";
import { OpeningRow } from "@/components/catalog/OpeningRow";
import { TimeRail } from "@/components/home/TimeRail";
import { EXAMPLES } from "@/components/search/examples";
import { SearchField } from "@/components/search/SearchField";
import { Sky } from "@/components/sky/Sky";
import { boardFrom, boardPreview, freeCount } from "@/lib/board";
import type { Catalog } from "@/lib/catalog-types";
import { useLiveCatalog } from "@/lib/client/catalog-store";
import { useSavedTickets } from "@/lib/client/guest";
import { useSession } from "@/lib/client/session";
import { addDaysToDateString, getPanamaDayOfWeek } from "@/lib/dates";
import { dayLabel, dayPhrase, formatMinute, momentAt, nextDays } from "@/lib/when";

const ROWS = 8;
const loadPanel = () => import("@/components/search/SearchPanel").then((m) => m.SearchPanel);
const SearchPanel = dynamic(loadPanel, { ssr: false });
const ForYou = dynamic(() => import("@/components/home/ForYou").then((m) => m.ForYou), { ssr: false });

/**
 * La portada viva: el cielo de esta hora, la caja donde se pide y el tablero de quién está libre.
 * Mover la hora cambia las tres cosas a la vez.
 */
export function HomeLive({ catalog: initial }: { catalog: Catalog }) {
  const router = useRouter();
  const catalog = useLiveCatalog(initial);
  const { businesses, busyIndex, now, ready } = catalog;
  const { session } = useSession();
  const tickets = useSavedTickets();

  // ── Hora elegida ──
  const [picked, setPicked] = useState<{ date: string; minute: number } | null>(null);
  const current = useMemo(() => (now ? momentAt(now * 1000) : null), [now]);
  const live = picked === null;
  const today = current?.date ?? "";
  const moment = picked ?? current;
  const railDays = useMemo(() => {
    if (!today) return [];
    const days = nextDays(today, 9);
    const saturday = days.slice(2).find((d) => getPanamaDayOfWeek(d.date) === 6);
    return [days[0], days[1], ...(saturday ? [saturday] : [])];
  }, [today]);

  const pick = (date: string, minute: number) => {
    if (!current) return;
    // Una hora de hoy que ya pasó es la de mañana.
    const passed = date === current.date && minute < current.minute - 20;
    setPicked({ date: passed ? addDaysToDateString(current.date, 1) : date || current.date, minute });
  };

  const settled = useDeferredValue(moment);
  const board = useMemo(() => (ready && settled ? boardFrom(businesses, settled, busyIndex, now, today) : null), [ready, settled, businesses, busyIndex, now, today]);
  const count = useMemo(() => (ready && settled ? freeCount(businesses, settled, busyIndex, now) : null), [ready, settled, businesses, busyIndex, now]);
  const preview = useMemo(() => (board ? [] : boardPreview(catalog, busyIndex, ROWS)), [board, catalog, busyIndex]);
  const [all, setAll] = useState(false);

  // ── Búsqueda ──
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const typed = query.trim().length >= 2;

  const type = (value: string) => {
    setQuery(value);
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node) && !(event.target as HTMLElement).closest?.("dialog")) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const href = `/buscar?q=${encodeURIComponent(query.trim())}`;
  const next = session?.next
    ? { href: "/mis-reservas", business: session.next.businessName, start: Date.parse(session.next.startTime) / 1000 }
    : !session && tickets[0]
      ? { href: `/reserva/${tickets[0].id}`, business: tickets[0].business, start: tickets[0].start }
      : null;
  const nextMoment = next && now ? momentAt(next.start * 1000) : null;

  const title = !moment || live ? "Lo próximo que hay libre" : `Libre ${dayPhrase(moment.date, today)} desde las ${formatMinute(moment.minute)}`;
  const rows = board ? (all ? board : board.slice(0, ROWS)) : preview;

  return (
    <>
      <section id="cielo" className="relative isolate flex min-h-[max(700px,min(100svh,940px))] flex-col text-white">
        <Sky minute={picked ? picked.minute : null} className="-z-10" />
        <div aria-hidden="true" className="hero-shade -z-10" />
        <div className="wrap pt-[calc(var(--header)+var(--sat)+clamp(26px,7.5vh,84px))]">
          <h1 className="display text-[clamp(42px,6vw,88px)]">
            <span className="block [text-wrap:balance]">Gente de confianza, </span>
            <span className="block [text-wrap:balance]">a la hora que tú digas.</span>
          </h1>
          <p className="on-sky mt-5 max-w-[46ch] text-pretty text-[18px] leading-[1.45] min-[900px]:mt-6 min-[900px]:max-w-none min-[900px]:text-[21px]">
            <span className="min-[900px]:block">Un técnico, un músico, una limpieza o una cancha en Panamá. </span>
            <span className="min-[900px]:block">Se reserva en menos de un minuto y sin crear cuenta.</span>
          </p>

          <div ref={box} className="relative z-20 mt-7 max-w-[720px] min-[900px]:mt-8">
            <SearchField ref={field} value={query} onChange={type} onFocus={() => (void loadPanel(), setOpen(true))} onSubmit={() => (typed ? router.push(href) : field.current?.focus())} />
            {open && typed ? (
              <div className="bk-pop absolute inset-x-0 top-full mt-2 max-h-[min(62svh,560px)] overflow-y-auto overscroll-contain rounded-[18px] bg-panel p-5 text-ink shadow-[0_24px_70px_-12px_rgb(5_10_40/0.6)] ring-1 ring-line">
                <SearchPanel query={query} catalog={catalog} today={today} moreHref={href} />
              </div>
            ) : (
              <ul className="on-sky mt-3.5 flex flex-wrap gap-x-5 gap-y-1 text-[16px] font-medium">
                {EXAMPLES.slice(0, 3).map((example, index) => (
                  <li key={example} className={index > 0 ? "max-[899px]:hidden" : ""}>
                    <button
                      type="button"
                      onClick={() => {
                        type(example);
                        field.current?.focus();
                      }}
                      className="bk-ul min-h-9 text-left"
                    >
                      {example}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {next && nextMoment ? (
            <Link href={next.href} className="on-sky mt-3 inline-block text-[16px] font-medium underline decoration-white/50 underline-offset-4 hover:decoration-white">
              Tu próxima reserva: {dayLabel(nextMoment.date, today).toLowerCase()}, {formatMinute(nextMoment.minute)}, {next.business}
            </Link>
          ) : null}
        </div>

        <div className="wrap mt-auto pb-[calc(20px+var(--tabbar))] pt-[clamp(28px,calc(9vh-var(--tabbar)*0.6),112px)] min-[900px]:pb-6">
          <TimeRail days={railDays} date={moment?.date ?? ""} minute={moment?.minute ?? 720} live={live} count={count} onChange={pick} onLive={() => setPicked(null)} />
        </div>
      </section>

      {session?.role === "customer" ? <ForYou catalog={catalog} today={today} /> : null}

      <section id="libres" aria-labelledby="libres-titulo" className="wrap pt-14 min-[900px]:pt-20">
        <h2 id="libres-titulo" className="display num text-[clamp(28px,4vw,52px)]">
          {title}
        </h2>
        <DemoNote businesses={businesses} className="mt-3" />
        {businesses.length ? (
          <>
            <ul className="mt-6 divide-y divide-line border-y border-line min-[900px]:mt-8" aria-busy={!board}>
              {rows.map((row) => (
                <OpeningRow key={row.business.id} business={row.business} service={row.service} slots={row.slots} promoted={row.promoted} today={today} date={moment?.date} morph />
              ))}
            </ul>
            {board && board.length > ROWS && !all ? (
              <button type="button" onClick={() => setAll(true)} className="bk-pill bk-pill-outline mt-6">
                Ver los {board.length} que tienen horas
              </button>
            ) : null}
          </>
        ) : (
          <p className="mt-6 text-[18px] text-sub">Pronto vas a ver aquí a quién reservar.</p>
        )}
      </section>
    </>
  );
}
