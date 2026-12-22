"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { SlotPill, SlotSkeleton } from "@/components/booking/SlotPill";
import { Artwork, ObjectImage, objectBackground } from "@/components/ui/Artwork";
import { ChevronLeftIcon, ChevronRightIcon, ExternalLinkIcon } from "@/components/ui/Icons";
import type { CatalogBusiness, CatalogService } from "@/lib/catalog-types";
import { CATEGORIES } from "@/lib/categories";
import { formatUSD } from "@/lib/currency";
import type { Slot } from "@/lib/slots";

/**
 * Piezas de la portada tipo tienda: un titular de dos tonos y, debajo, un estante
 * horizontal de tarjetas grandes que llega hasta el borde de la pantalla.
 */

export type ShelfItem = {
  business: CatalogBusiness;
  /** El servicio cuyas horas se muestran; null en una ficha informativa */
  service: CatalogService | null;
  /** Próximas horas libres; null mientras no se sabe cuáles son */
  slots: Slot[] | null;
  /** Ocupa un lugar pagado (Destacado) en esta lista: lleva la etiqueta */
  promoted?: boolean;
};

const CARD_WIDTH = "w-[min(309px,80vw)] min-[900px]:w-[313px]";
const LEAD_WIDTH = "w-[min(309px,80vw)] min-[900px]:w-[400px]";
/** Tarjeta enlazada: sube 2px al pasar el cursor y se hunde un poco al tocarla (no al tocar una hora). */
const CARD_MOTION =
  "transition-[transform,box-shadow] duration-200 [transition-timing-function:cubic-bezier(0.23,1,0.32,1)] hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-24px_rgba(0,0,0,0.6)] active:translate-y-0 active:scale-[0.985] has-[.bk-slot:active]:scale-100";

/** Titular de dos tonos: la primera frase en blanco y la segunda en gris, al mismo tamaño. */
export function ShelfHeading({
  id,
  lead,
  rest,
  action,
}: {
  id?: string;
  lead: string;
  rest?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div
      className="mx-auto mb-4 flex w-full max-w-[1024px] flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-6 min-[900px]:mb-5 min-[900px]:px-[22px]"
    >
      <h2
        id={id}
        className="text-[24px] font-semibold leading-[1.17] tracking-[-0.012em] text-[#f5f5f7] min-[900px]:text-[28px] min-[900px]:leading-[1.14]"
      >
        {lead}
        {rest ? <span className="text-[#86868b]"> {rest}</span> : null}
      </h2>
      {action}
    </div>
  );
}

/**
 * Estante horizontal con flechas debajo, a la derecha. `more` es el enlace a la lista completa, a la
 * izquierda. `order` cambia cuando las tarjetas se reordenan al llegar las horas de verdad.
 */
export function Shelf({ label, more, order, children }: { label: string; more?: ReactNode; order?: string; children: ReactNode }) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const touched = useRef(false);

  // El navegador persigue la tarjeta que estaba primero aunque cambie de lugar. Si nadie ha movido el
  // estante todavía, tiene que seguir empezando por el principio.
  useLayoutEffect(() => {
    if (!touched.current && scrollerRef.current) scrollerRef.current.scrollLeft = 0;
  }, [order]);
  const [edges, setEdges] = useState({ overflow: false, atStart: true, atEnd: false });

  useEffect(() => {
    const scroller = scrollerRef.current;
    const track = trackRef.current;
    if (!scroller || !track) return;

    let frame = 0;
    const measure = () => {
      frame = 0;
      const max = scroller.scrollWidth - scroller.clientWidth;
      const next = {
        overflow: max > 8,
        atStart: scroller.scrollLeft <= 4,
        atEnd: scroller.scrollLeft >= max - 4,
      };
      setEdges((prev) =>
        prev.overflow === next.overflow && prev.atStart === next.atStart && prev.atEnd === next.atEnd
          ? prev
          : next,
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    scroller.addEventListener("scroll", schedule, { passive: true });
    // El observador avisa una vez al empezar y cada vez que cambia el ancho disponible o el contenido.
    const observer = new ResizeObserver(schedule);
    observer.observe(scroller);
    observer.observe(track);

    return () => {
      scroller.removeEventListener("scroll", schedule);
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const page = (direction: 1 | -1) => {
    touched.current = true;
    const scroller = scrollerRef.current;
    const track = trackRef.current;
    if (!scroller || !track) return;
    const first = track.firstElementChild as HTMLElement | null;
    const second = first?.nextElementSibling as HTMLElement | null;
    // Paso: la distancia entre una tarjeta y la siguiente; se avanza lo que cabe entero en pantalla.
    const pitch = first && second ? second.offsetLeft - first.offsetLeft : (first?.offsetWidth ?? 320);
    const visible = Math.max(1, Math.floor(scroller.clientWidth / pitch) - 1);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scroller.scrollBy({ left: direction * visible * pitch, behavior: reduce ? "auto" : "smooth" });
  };

  const paddle =
    "grid h-11 w-11 cursor-pointer place-items-center rounded-full outline-none disabled:cursor-default disabled:opacity-35 [&>span]:transition-colors [&>span]:duration-300 enabled:hover:[&>span]:bg-white/[0.22] focus-visible:[&>span]:ring-2 focus-visible:[&>span]:ring-[#2997ff]";
  const paddleFace = "grid h-9 w-9 place-items-center rounded-full bg-white/[0.12] text-[#f5f5f7]";

  return (
    <div className="bk-shelf-wrap">
      <div
        ref={scrollerRef}
        className="bk-shelf"
        role="group"
        aria-label={label}
        onPointerDown={() => (touched.current = true)}
        onWheel={() => (touched.current = true)}
        onKeyDown={() => (touched.current = true)}
      >
        <div ref={trackRef} className="bk-shelf-track">
          {children}
        </div>
      </div>
      {(edges.overflow || more) && (
        <div className="mx-auto mt-2 flex min-h-11 w-full max-w-[1024px] items-center gap-1 pl-6 pr-5 min-[900px]:pl-[22px] min-[900px]:pr-[18px]">
          <div className="mr-auto">{more}</div>
          <button
            type="button"
            aria-label={`${label}: anteriores`}
            disabled={edges.atStart}
            onClick={() => page(-1)}
            className={paddle}
          >
            <span className={paddleFace}>
              <ChevronLeftIcon className="h-[18px] w-[18px]" />
            </span>
          </button>
          <button
            type="button"
            aria-label={`${label}: siguientes`}
            disabled={edges.atEnd}
            onClick={() => page(1)}
            className={paddle}
          >
            <span className={paddleFace}>
              <ChevronRightIcon className="h-[18px] w-[18px]" />
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Tarjeta de negocio: objeto o foto arriba; debajo, nombre, servicio y zona; al pie, las próximas horas
 * libres y el precio. Tocar una hora abre la reserva; tocar lo demás, la página del negocio.
 */
export function BusinessShelfCard({
  item: { business, service, slots, promoted },
  today,
  note,
  fluid = false,
  priority = false,
}: {
  item: ShelfItem;
  /** Fecha de hoy en Panamá, para decir «Mañana» o el día cuando la hora no es de hoy */
  today: string;
  /** Línea pequeña sobre el nombre: por qué se sugiere */
  note?: string;
  /** Ocupa su columna en la lista de resultados: en el teléfono es una fila, no una tarjeta alta */
  fluid?: boolean;
  priority?: boolean;
}) {
  const what = service?.name ?? CATEGORIES[business.category].label;
  // Una hora de otro día lleva el nombre del día y ocupa más: ahí cabe una sola.
  const visible = slots?.length && (slots[0].date !== today || (service?.price ?? 0) >= 1000) ? 1 : 2;

  return (
    <article className={`group relative flex bg-[#1d1d1f] ${CARD_MOTION} ${fluid ? "bk-card-fluid w-full" : `${CARD_WIDTH} flex-col rounded-[28px]`}`}>
      <div aria-hidden="true" className={`bk-card-media shrink-0 overflow-hidden ${fluid ? "" : "aspect-[4/3] w-full rounded-t-[28px]"}`}>
        <Artwork src={business.cover} alt="" category={business.category} priority={priority} />
      </div>
      {promoted && (
        <span className="absolute left-3 top-3 z-[1] inline-flex items-center rounded-full bg-black/60 px-2.5 py-1.5 text-[14px] font-medium leading-none text-white ring-1 ring-inset ring-white/15 backdrop-blur-md min-[560px]:left-4 min-[560px]:top-4">
          Destacado
        </span>
      )}
      <div className={`bk-card-body flex-1 ${fluid ? "" : "px-6 pb-6 pt-5 min-[900px]:px-7"}`}>
        <div className="bk-card-name min-w-0">
          {note && <p className="mb-1 text-[14px] leading-[1.43] text-[#86868b]">{note}</p>}
          <h3 className="text-[17px] font-semibold leading-[1.24] tracking-[-0.022em] text-[#f5f5f7]">
            <Link href={`/negocios/${business.id}`} className="-my-[2px] line-clamp-2 py-[2px] outline-none after:absolute after:inset-0 after:rounded-[inherit] after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-[#2997ff]">
              {business.name}
            </Link>
          </h3>
        </div>
        <p className="bk-card-place mt-1 line-clamp-2 text-[14px] leading-[1.43] text-[#86868b]">
          {what} en {business.zone ?? "Panamá"}
        </p>
        <div className="bk-card-slots flex min-h-10 items-center gap-2">
          {business.listedOnly ? (
            <p className="text-[14px] text-[#86868b]">Aún sin reservas aquí</p>
          ) : slots === null ? (
            <SlotSkeleton />
          ) : service && slots.length > 0 ? (
            slots.slice(0, visible).map((slot) => <SlotPill key={`${slot.date}-${slot.minute}`} business={business} service={service} slot={slot} today={today} />)
          ) : (
            <p className="text-[14px] text-[#86868b]">Sin horas libres por ahora</p>
          )}
        </div>
        {service && <p className="bk-card-price text-[17px] font-semibold tracking-[-0.022em] text-[#f5f5f7] tabular-nums">{formatUSD(service.price)}</p>}
      </div>
    </article>
  );
}

/** Mosaico de una categoría: su nombre, cuántos atienden hoy y desde cuánto, sobre un objeto de lo que ofrece. */
export function CategoryTile({ title, line, object, onClick }: { title: string; line: string; object: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={objectBackground(object, "80% 55% at 50% 66%")}
      className={`group relative flex h-[336px] w-[min(258px,70vw)] cursor-pointer flex-col overflow-hidden rounded-[28px] text-left ${CARD_MOTION}`}
    >
      <span className="relative z-10 block p-6">
        <span className="block text-[20px] font-semibold leading-[1.2] tracking-[-0.018em] text-white">{title}</span>
        <span className="mt-1.5 block text-[15px] leading-[1.4] text-white/85 tabular-nums">{line}</span>
      </span>
      <ObjectImage name={object} sizes="360px" className="bk-hero-art absolute bottom-0 left-1/2 aspect-[4/3] w-[128%] max-w-none -translate-x-1/2" />
    </button>
  );
}

/** Tarjeta ancha que lleva a otra página: texto arriba, fondo de color y un botón con flecha. */
export function ShelfLeadCard({ eyebrow, title, description, art, actionLabel, href }: { eyebrow: string; title: string; description?: string; art: ReactNode; actionLabel: string; href: string }) {
  return (
    <Link href={href} className={`group relative flex min-h-[380px] flex-col overflow-hidden rounded-[28px] bg-[#1d1d1f] text-left ${CARD_MOTION} ${LEAD_WIDTH}`}>
      <span aria-hidden="true" className="absolute inset-0">
        {art}
      </span>
      <span className="relative z-10 block p-6 min-[900px]:p-7">
        <span className="block text-[14px] font-medium leading-[1.33] text-white/85">{eyebrow}</span>
        <span className="mt-2 block text-[24px] font-semibold leading-[1.17] tracking-[-0.012em] text-white min-[900px]:text-[28px] min-[900px]:leading-[1.14]">{title}</span>
        {description && <span className="mt-2 block max-w-[280px] text-[15px] leading-[1.4] text-white/85 min-[900px]:text-[17px] min-[900px]:leading-[1.35]">{description}</span>}
      </span>
      <span aria-hidden="true" className="absolute bottom-6 right-6 z-10 grid h-9 w-9 place-items-center rounded-full bg-black/70 text-white transition-colors duration-300 group-hover:bg-black">
        <ExternalLinkIcon className="h-4 w-4" />
      </span>
      <span className="sr-only">{actionLabel}</span>
    </Link>
  );
}

/** Tarjeta de media altura con un icono y una frase; se apilan de dos en dos. */
export function ShelfInfoCard({
  icon,
  lead,
  rest,
}: {
  icon: ReactNode;
  lead: string;
  rest: string;
}) {
  return (
    <div className="flex flex-col rounded-[28px] bg-[#1d1d1f] p-6 min-[900px]:p-7">
      <span aria-hidden="true" className="block h-9 w-9">
        {icon}
      </span>
      <p className="mt-4 text-[19px] font-semibold leading-[1.21] tracking-[-0.012em] text-[#f5f5f7] min-[900px]:text-[21px] min-[900px]:leading-[1.19]">
        {lead} <span className="text-[#86868b]">{rest}</span>
      </p>
    </div>
  );
}

/** Columna de dos tarjetas de media altura, del mismo ancho que una tarjeta de negocio. */
export function ShelfStack({ children }: { children: ReactNode }) {
  return <div className={`grid auto-rows-fr gap-5 ${CARD_WIDTH}`}>{children}</div>;
}
