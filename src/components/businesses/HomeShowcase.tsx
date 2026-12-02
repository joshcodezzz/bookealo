"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Artwork } from "@/components/ui/Artwork";
import type { ShelfBusiness } from "@/components/businesses/StoreShelf";
import { formatUSD } from "@/lib/currency";

/**
 * Portada de escaparate: bloques a pantalla completa apilados, una cuadrícula de
 * tarjetas grandes que alterna negro y gris claro, y un carrusel panorámico.
 * Cada bloque ofrece como máximo dos acciones.
 */

export type Tone = "dark" | "light";

export type ShowcaseAction = {
  label: string;
  href?: string;
  onClick?: () => void;
};

const TONE: Record<
  Tone,
  { surface: string; title: string; sub: string; outline: string }
> = {
  dark: {
    surface: "bg-black",
    title: "text-[#f5f5f7]",
    sub: "text-[#f5f5f7]",
    outline:
      "border-[#2997ff] text-[#2997ff] hover:bg-[#2997ff] hover:text-white",
  },
  light: {
    surface: "bg-[#f5f5f7]",
    title: "text-[#1d1d1f]",
    sub: "text-[#1d1d1f]",
    outline:
      "border-[#0071e3] text-[#0071e3] hover:bg-[#0071e3] hover:text-white",
  },
};

/** Par de botones píldora: el primero relleno, el segundo de contorno. */
export function PillActions({
  actions,
  tone,
  size = "lg",
}: {
  actions: ShowcaseAction[];
  tone: Tone;
  size?: "lg" | "sm";
}) {
  const base =
    size === "lg"
      ? "min-h-11 px-[22px] text-[17px]"
      : "min-h-11 px-4 text-[14px] min-[900px]:min-h-9";
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-2.5">
      {actions.slice(0, 2).map((action, index) => {
        const className = `bk-tx inline-flex cursor-pointer items-center justify-center rounded-full border leading-none transition-colors duration-300 ${base} ${
          index === 0
            ? "border-[#0071e3] bg-[#0071e3] text-white hover:border-[#0077ed] hover:bg-[#0077ed]"
            : TONE[tone].outline
        }`;
        return action.href ? (
          <Link key={action.label} href={action.href} className={className}>
            {action.label}
          </Link>
        ) : (
          <button
            key={action.label}
            type="button"
            onClick={action.onClick}
            className={className}
          >
            {action.label}
          </button>
        );
      })}
    </div>
  );
}

/** Tres fotos en abanico que asoman desde el borde inferior del bloque. */
export function PhotoFan({
  items,
  tone,
}: {
  items: ShelfBusiness[];
  tone: Tone;
}) {
  const [center, left, right] = items;
  if (!center) return null;
  const shadow =
    tone === "light"
      ? "shadow-[0_30px_60px_-20px_rgba(0,0,0,0.35)]"
      : "shadow-[0_30px_70px_-20px_rgba(0,0,0,0.9)] ring-1 ring-white/10";
  const card = (business: ShelfBusiness, className: string) => (
    <div
      className={`absolute bottom-0 aspect-[3/4] overflow-hidden rounded-[28px] ${shadow} ${className}`}
    >
      <Artwork
        src={business.cover_image_url}
        alt=""
        seed={business.id}
        category={business.artKind}
        size="cover"
        className="!rounded-none"
      />
    </div>
  );
  return (
    <div
      aria-hidden="true"
      data-reveal
      className="pointer-events-none relative mx-auto mt-auto h-[250px] w-full max-w-[620px] min-[900px]:h-[340px]"
    >
      {left &&
        card(
          left,
          "left-[4%] w-[40%] origin-bottom-right translate-y-[18%] -rotate-[7deg] min-[900px]:left-[6%]",
        )}
      {right &&
        card(
          right,
          "right-[4%] w-[40%] origin-bottom-left translate-y-[18%] rotate-[7deg] min-[900px]:right-[6%]",
        )}
      {card(center, "left-1/2 w-[46%] -translate-x-1/2 translate-y-[8%]")}
    </div>
  );
}

/** Bloque a pantalla completa: texto centrado arriba, dos píldoras y el visual abajo. */
export function HeroBlock({
  tone,
  eyebrow,
  title,
  titleAs = "h2",
  subtitle,
  actions,
  children,
  visual,
  id,
  collapsed = false,
}: {
  tone: Tone;
  /** Plegado: solo queda el contenido extra (el buscador), sin texto ni visual. */
  collapsed?: boolean;
  eyebrow?: string;
  title: ReactNode;
  titleAs?: "h1" | "h2";
  subtitle: ReactNode;
  actions: ShowcaseAction[];
  /** Contenido extra entre las píldoras y el visual (p. ej. el buscador) */
  children?: ReactNode;
  visual?: ReactNode;
  id?: string;
}) {
  const t = TONE[tone];
  const Title = titleAs;
  return (
    <section
      id={id}
      className={`relative flex flex-col items-center px-6 text-center ${t.surface} ${
        collapsed
          ? "pb-8 pt-8 min-[900px]:pb-10 min-[900px]:pt-12"
          : "min-h-[580px] overflow-hidden pt-12 min-[900px]:min-h-[692px] min-[900px]:pt-14"
      }`}
    >
      {/* El orden de estos tres hijos no cambia al plegar: así el buscador conserva el foco. */}
      {collapsed ? (
        <Title className="sr-only">{title}</Title>
      ) : (
        <div data-reveal className="flex w-full flex-col items-center">
          {eyebrow && (
            <p className="mb-1.5 text-[12px] font-semibold uppercase leading-[1.33] tracking-[0.2em] text-[#2997ff]">
              {eyebrow}
            </p>
          )}
          <Title
            className={`text-[32px] font-semibold leading-[1.125] tracking-[-0.003em] min-[900px]:text-[56px] min-[900px]:leading-[1.07] min-[900px]:tracking-[-0.005em] ${t.title}`}
          >
            {title}
          </Title>
          <p
            className={`mt-1.5 max-w-[640px] text-[19px] leading-[1.21] tracking-[0.012em] [text-wrap:balance] min-[900px]:text-[28px] min-[900px]:leading-[1.14] min-[900px]:tracking-[0.007em] ${t.sub}`}
          >
            {subtitle}
          </p>
          <div className="mt-4 min-[900px]:mt-5">
            <PillActions actions={actions} tone={tone} />
          </div>
        </div>
      )}
      {children}
      {collapsed ? null : visual}
    </section>
  );
}

/** Tarjeta de la cuadrícula 2×3: título, frase, hasta dos píldoras pequeñas y un visual al pie. */
export function PromoTile({
  tone,
  title,
  subtitle,
  actions,
  visual,
}: {
  tone: Tone;
  title: string;
  subtitle: string;
  actions: ShowcaseAction[];
  visual: ReactNode;
}) {
  const t = TONE[tone];
  return (
    <section
      className={`relative flex h-[500px] flex-col items-center overflow-hidden px-6 pt-10 text-center min-[900px]:h-[580px] min-[900px]:pt-[52px] ${t.surface}`}
    >
      <div data-reveal className="flex w-full flex-col items-center">
        <h3
          className={`text-[32px] font-semibold leading-[1.125] tracking-[0.004em] min-[900px]:text-[40px] min-[900px]:leading-[1.1] min-[900px]:tracking-[0em] ${t.title}`}
        >
          {title}
        </h3>
        <p
          className={`mt-1 max-w-[440px] text-[19px] leading-[1.21] tracking-[0.012em] [text-wrap:balance] min-[900px]:text-[21px] min-[900px]:leading-[1.19] ${t.sub}`}
        >
          {subtitle}
        </p>
        <div className="mt-3.5">
          <PillActions actions={actions} tone={tone} size="sm" />
        </div>
      </div>
      <div aria-hidden="true" className="mt-auto flex w-full justify-center">
        {visual}
      </div>
    </section>
  );
}

const AUTOPLAY_MS = 5000;

/** Carrusel panorámico: la tarjeta central a gran tamaño y las vecinas asomando atenuadas. */
export function FeaturedCarousel({
  items,
  contextFor,
}: {
  items: ShelfBusiness[];
  /** Texto corto que acompaña al botón, p. ej. «Belleza y Estilo» */
  contextFor: (business: ShelfBusiness) => string;
}) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hovering, setHovering] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const touchX = useRef<number | null>(null);
  const count = items.length;
  const active = Math.min(index, count - 1);

  useEffect(() => {
    if (!playing || hovering || count < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      // Solo avanza si el carrusel está a la vista y la pestaña activa.
      const rect = rootRef.current?.getBoundingClientRect();
      if (
        !rect ||
        document.hidden ||
        rect.bottom < 0 ||
        rect.top > window.innerHeight
      )
        return;
      setIndex((i) => (i + 1) % count);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [playing, hovering, count]);

  if (count === 0) return null;
  const go = (next: number) => setIndex(((next % count) + count) % count);

  return (
    <div
      ref={rootRef}
      className="bk-carousel"
      onPointerEnter={(event) =>
        event.pointerType === "mouse" && setHovering(true)
      }
      onPointerLeave={() => setHovering(false)}
      onFocusCapture={() => setHovering(true)}
      onBlurCapture={() => setHovering(false)}
    >
      <div
        className="overflow-hidden"
        onTouchStart={(event) => {
          touchX.current = event.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          const start = touchX.current;
          const end = event.changedTouches[0]?.clientX;
          touchX.current = null;
          if (start === null || end === undefined || Math.abs(end - start) < 40)
            return;
          go(active + (end < start ? 1 : -1));
        }}
      >
        <div
          className="bk-carousel-track"
          style={{ "--i": active } as CSSProperties}
          role="group"
          aria-roledescription="carrusel"
          aria-label="Negocios destacados"
        >
          {items.map((business, i) => {
            const isActive = i === active;
            const price =
              business.minPrice !== null
                ? `Desde ${formatUSD(business.minPrice)}`
                : "Ver horarios";
            return (
              <div
                key={business.id}
                aria-hidden={!isActive}
                className={`bk-carousel-card relative h-[420px] overflow-hidden rounded-[20px] bg-[#1d1d1f] transition-[opacity,transform] duration-700 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] min-[900px]:h-[540px] ${
                  isActive ? "opacity-100" : "scale-[0.96] opacity-45"
                }`}
              >
                <div aria-hidden="true" className="absolute inset-0">
                  <Artwork
                    src={business.cover_image_url}
                    alt=""
                    seed={business.id}
                    category={business.artKind}
                    size="cover"
                    className="!rounded-none"
                  />
                </div>
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/80 to-transparent"
                />
                {isActive ? (
                  <div className="absolute inset-x-0 bottom-0 flex flex-col items-start gap-3 p-6 text-left min-[900px]:flex-row min-[900px]:items-center min-[900px]:gap-4 min-[900px]:p-10">
                    <Link
                      href={`/negocios/${business.id}`}
                      className="bk-tx inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-white px-[22px] text-[17px] text-[#1d1d1f] shadow-lg hover:bg-[#f5f5f7]"
                    >
                      Reservar
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 12 12"
                        className="h-2.5 w-2.5"
                        fill="currentColor"
                      >
                        <path d="M2.5 1.2v9.6L10.5 6z" />
                      </svg>
                      <span className="sr-only">en {business.name}</span>
                    </Link>
                    <p className="text-[17px] leading-[1.24] text-white min-[900px]:text-[19px]">
                      <span className="font-semibold">{business.name}</span>
                      <span className="text-white/85">
                        {" "}
                        • {contextFor(business)} •{" "}
                        <span className="tabular-nums">{price}</span>
                      </span>
                    </p>
                  </div>
                ) : (
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => go(i)}
                    className="absolute inset-0 cursor-pointer"
                    aria-label={`Mostrar ${business.name}`}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {count > 1 && (
        <div className="relative mx-auto flex max-w-[1060px] items-center justify-center px-6 pt-1">
          <div className="flex items-center gap-1">
            {items.map((business, i) => (
              <button
                key={business.id}
                type="button"
                aria-label={`Ir a ${business.name}`}
                aria-current={i === active}
                onClick={() => go(i)}
                className="grid h-11 w-6 cursor-pointer place-items-center"
              >
                <span
                  className={`block h-2 rounded-full transition-[width,background-color] duration-500 ${
                    i === active ? "w-6 bg-[#1d1d1f]" : "w-2 bg-[#86868b]"
                  }`}
                />
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={
              playing ? "Pausar el carrusel" : "Reproducir el carrusel"
            }
            className="absolute right-4 grid h-11 w-11 cursor-pointer place-items-center"
          >
            <span className="grid h-7 w-7 place-items-center rounded-full bg-[#e8e8ed] text-[#1d1d1f]">
              <svg
                aria-hidden="true"
                viewBox="0 0 12 12"
                className="h-2.5 w-2.5"
                fill="currentColor"
              >
                {playing ? (
                  <path d="M2.5 1.5h2.5v9H2.5zM7 1.5h2.5v9H7z" />
                ) : (
                  <path d="M3 1.2v9.6L10.5 6z" />
                )}
              </svg>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
