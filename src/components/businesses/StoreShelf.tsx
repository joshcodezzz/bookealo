"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Artwork } from "@/components/ui/Artwork";
import { ChevronLeftIcon, ChevronRightIcon, ExternalLinkIcon } from "@/components/ui/Icons";
import { formatUSD } from "@/lib/currency";
import type { ArtKind } from "@/lib/categories";

/**
 * Piezas de la portada tipo tienda: un titular de dos tonos y, debajo, un estante
 * horizontal de tarjetas grandes que llega hasta el borde de la pantalla.
 */

export type ShelfBusiness = {
  id: string;
  name: string;
  zone: string | null;
  cover_image_url: string | null;
  artKind: ArtKind;
  minPrice: number | null;
  /** Hora legible de la primera franja libre de hoy, o null */
  todayFirstSlot: string | null;
  /** Reservas reales de los últimos 30 días */
  recentBookings: number;
  /** Ficha informativa: el negocio aún no recibe reservas aquí (no tiene servicios cargados). */
  listedOnly?: boolean;
};

/** La prueba social solo aparece cuando el número es real y significativo */
const SOCIAL_PROOF_MIN = 10;

const CARD_WIDTH = "w-[min(309px,80vw)] min-[900px]:w-[313px]";
const LEAD_WIDTH = "w-[min(309px,80vw)] min-[900px]:w-[400px]";
const CARD_MOTION =
  "transition-transform duration-300 [transition-timing-function:cubic-bezier(0.23,1,0.32,1)] hover:scale-[1.012] active:scale-[0.985]";

/** El brillo de la tarjeta sigue al cursor: se guarda su posición dentro de la tarjeta. */
export function trackGlow(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== "mouse") return;
  const el = event.currentTarget;
  const rect = el.getBoundingClientRect();
  el.style.setProperty("--gx", `${event.clientX - rect.left}px`);
  el.style.setProperty("--gy", `${event.clientY - rect.top}px`);
}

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
      data-reveal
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

/** Estante horizontal con flechas de paginación debajo, alineadas a la derecha. */
export function Shelf({ label, children }: { label: string; children: ReactNode }) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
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
    <div data-reveal className="bk-shelf-wrap">
      <div ref={scrollerRef} className="bk-shelf" role="group" aria-label={label}>
        <div ref={trackRef} className="bk-shelf-track">
          {children}
        </div>
      </div>
      {edges.overflow && (
        <div className="mx-auto mt-2 flex w-full max-w-[1024px] justify-end gap-1 px-5 min-[900px]:px-[18px]">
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

/** Tarjeta de negocio: foto arriba; debajo, nombre y zona; al pie, precio y flecha. */
export function BusinessShelfCard({
  business,
  eyebrow,
  context,
  fluid = false,
  reveal = false,
}: {
  business: ShelfBusiness;
  /** Línea pequeña sobre el nombre. Si no se pasa, se usa la disponibilidad de hoy. */
  eyebrow?: string;
  /** Dato previo a la zona, p. ej. la categoría cuando la lista mezcla varias. */
  context?: string;
  /** Ocupa el ancho de su columna (cuadrícula de resultados) en vez del ancho fijo del estante. */
  fluid?: boolean;
  /** Aparece al entrar en pantalla (solo para cuadrículas; en un estante entra el estante entero). */
  reveal?: boolean;
}) {
  const today = business.todayFirstSlot ? `Hoy desde ${business.todayFirstSlot}` : null;
  const topLine = business.listedOnly ? "Aún sin reservas aquí" : (eyebrow ?? today);
  const place = [context, business.zone || "Panamá", eyebrow && today ? today : null]
    .filter(Boolean)
    .join(" · ");

  // En la cuadrícula de resultados caben dos por fila en el teléfono: ahí la tarjeta se compacta.
  const c = fluid
    ? {
        root: "w-full rounded-[20px] min-[560px]:rounded-[28px]",
        media: "rounded-t-[20px] min-[560px]:rounded-t-[28px]",
        body: "px-3.5 pb-4 pt-3 min-[560px]:px-6 min-[560px]:pb-6 min-[560px]:pt-5 min-[900px]:px-7",
        title: "text-[15px] min-[560px]:text-[17px]",
        place: "text-[12px] min-[560px]:text-[14px]",
        proof: "hidden min-[560px]:block",
        foot: "pt-3 min-[560px]:pt-6",
        arrow: "hidden min-[560px]:grid",
      }
    : {
        root: `${CARD_WIDTH} rounded-[28px]`,
        media: "rounded-t-[28px]",
        body: "px-6 pb-6 pt-5 min-[900px]:px-7",
        title: "text-[17px]",
        place: "text-[14px]",
        proof: "block",
        foot: "pt-6",
        arrow: "grid",
      };

  return (
    <Link
      href={`/negocios/${business.id}`}
      onPointerMove={trackGlow}
      data-reveal={reveal ? "" : undefined}
      className={`bk-glow group relative flex flex-col bg-[#1d1d1f] ${CARD_MOTION} ${c.root}`}
    >
      <div aria-hidden="true" className={`aspect-[4/3] w-full overflow-hidden ${c.media}`}>
        <Artwork
          src={business.cover_image_url}
          alt={business.name}
          seed={business.id}
          category={business.artKind}
          size="cover"
          className="!rounded-none"
        />
      </div>
      <div className={`flex flex-1 flex-col ${c.body}`}>
        {topLine && (
          <p
            className={`text-[12px] font-semibold leading-[1.33] tabular-nums ${
              business.listedOnly ? "text-[#86868b]" : "text-[#34c470]"
            }`}
          >
            {topLine}
          </p>
        )}
        <h3 className={`mt-1 line-clamp-2 font-semibold leading-[1.24] tracking-[-0.022em] text-[#f5f5f7] ${c.title}`}>
          {business.name}
        </h3>
        <p className={`mt-1 truncate leading-[1.43] text-[#86868b] tabular-nums ${c.place}`}>{place}</p>
        {business.recentBookings >= SOCIAL_PROOF_MIN && (
          <p className={`mt-1 text-[12px] text-[#86868b] tabular-nums ${c.proof}`}>
            {business.recentBookings} reservas en los últimos 30 días
          </p>
        )}
        <div className={`mt-auto flex items-end justify-between gap-3 ${c.foot}`}>
          <p className="text-[14px] leading-[1.43] text-[#f5f5f7] tabular-nums">
            {business.listedOnly
              ? "Ver ficha"
              : business.minPrice !== null
                ? `Desde ${formatUSD(business.minPrice)}`
                : "Ver horarios"}
          </p>
          <span
            aria-hidden="true"
            className={`h-9 w-9 shrink-0 place-items-center rounded-full bg-white/[0.12] text-[#f5f5f7] transition-colors duration-300 group-hover:bg-white/[0.22] ${c.arrow}`}
          >
            <ChevronRightIcon className="h-[18px] w-[18px]" />
          </span>
        </div>
      </div>
    </Link>
  );
}

type LeadCardProps = {
  eyebrow: string;
  title: string;
  description?: string;
  /** Fondo decorativo: ocupa toda la tarjeta, detrás del texto */
  art: ReactNode;
  /** Qué hace la tarjeta, para lectores de pantalla: «Ver todo en Belleza y Estilo» */
  actionLabel: string;
} & ({ href: string; onClick?: never } | { onClick: () => void; href?: never });

/** Tarjeta ancha que abre un estante: texto arriba, ilustración de fondo y un botón con flecha. */
export function ShelfLeadCard({ eyebrow, title, description, art, actionLabel, href, onClick }: LeadCardProps) {
  const className = `group relative flex min-h-[380px] cursor-pointer flex-col overflow-hidden rounded-[28px] bg-[#1d1d1f] text-left ${CARD_MOTION} ${LEAD_WIDTH}`;
  const body = (
    <>
      <span aria-hidden="true" className="absolute inset-0">
        {art}
      </span>
      <span className="relative z-10 block p-6 min-[900px]:p-7">
        <span className="block text-[12px] font-semibold uppercase leading-[1.33] tracking-[0.04em] text-white/80 tabular-nums">
          {eyebrow}
        </span>
        <span className="mt-2 block text-[24px] font-semibold leading-[1.17] tracking-[-0.012em] text-white min-[900px]:text-[28px] min-[900px]:leading-[1.14]">
          {title}
        </span>
        {description && (
          <span className="mt-2 block max-w-[280px] text-[15px] leading-[1.4] text-white/80 tabular-nums min-[900px]:text-[17px] min-[900px]:leading-[1.35]">
            {description}
          </span>
        )}
      </span>
      <span
        aria-hidden="true"
        className="absolute bottom-6 right-6 z-10 grid h-9 w-9 place-items-center rounded-full bg-black/70 text-white transition-colors duration-300 group-hover:bg-black"
      >
        <ExternalLinkIcon className="h-4 w-4" />
      </span>
      <span className="sr-only">{actionLabel}</span>
    </>
  );

  if (href) {
    return (
      <Link href={href} className={className}>
        {body}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={className}>
      {body}
    </button>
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
    <div className="flex flex-1 flex-col rounded-[28px] bg-[#1d1d1f] p-6 min-[900px]:p-7">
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
  return <div className={`flex flex-col gap-5 ${CARD_WIDTH}`}>{children}</div>;
}
