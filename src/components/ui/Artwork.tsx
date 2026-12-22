"use client";

import { useState, type CSSProperties } from "react";
import { artFor, objectName } from "@/lib/art";
import { detectCategory, type BusinessCategory } from "@/lib/categories";

/**
 * Carátula de un negocio. Si subió su foto, se muestra la foto; si no, un objeto 3D propio de lo que
 * ofrece (un lente para el fotógrafo, un micrófono para el dúo) sobre el degradado de su categoría.
 *
 * Los objetos viven en `public/renders` con fondo transparente, así que el color lo pone el degradado.
 */
const GRADIENTS: Record<string, readonly [from: string, to: string]> = {
  "talents-1": ["#c08a2e", "#33220a"],
  "talents-2": ["#b0663a", "#2e170b"],
  "mandaos-1": ["#4f9e3a", "#14300f"],
  "mandaos-2": ["#2f8f6a", "#0b2b20"],
  "hogar-1": ["#4a6a8a", "#141f2b"],
  "hogar-2": ["#6a6f7a", "#1a1c21"],
  "limpieza-1": ["#2a9db0", "#0a2e35"],
  "limpieza-2": ["#3a8fc0", "#0d2a3a"],
  "belleza-1": ["#a5683a", "#2e1a0c"],
  "belleza-2": ["#b5677a", "#3a1520"],
  "bienestar-1": ["#6f9a7e", "#1b2e23"],
  "bienestar-2": ["#9a8466", "#2b2216"],
  "deportes-1": ["#2f9e55", "#0f3d22"],
  "deportes-2": ["#1f7fb8", "#0b2d45"],
  "clases-1": ["#3d5fb0", "#101c38"],
  "clases-2": ["#2f7a9e", "#0c2430"],
  "mascotas-1": ["#c0703a", "#33190a"],
  "mascotas-2": ["#b08a3a", "#2e220b"],
};

/** El degradado de la categoría con una luz suave detrás del objeto. */
export function objectBackground(name: string, light = "70% 60% at 50% 40%"): CSSProperties {
  const [from, to] = GRADIENTS[name] ?? ["#2c2c2e", "#111113"];
  return {
    background: `radial-gradient(${light}, rgb(255 255 255 / 0.16), transparent 70%), linear-gradient(rgb(0 0 0 / 0.34), rgb(0 0 0 / 0.34)), linear-gradient(160deg, ${from}, ${to})`,
  };
}

type ObjectImageProps = {
  name: string;
  /** Ancho con el que se muestra, para bajar solo el tamaño que hace falta */
  sizes: string;
  className?: string;
  /** Está a la vista al abrir la página: se descarga primero */
  priority?: boolean;
};

export function ObjectImage({ name, sizes, className = "", priority = false }: ObjectImageProps) {
  const file = (width: number) => `/renders/${name}-${width}.avif`;
  return (
    <picture className="contents">
      <source type="image/avif" srcSet={`${file(240)} 240w, ${file(480)} 480w, ${file(960)} 960w`} sizes={sizes} />
      <img
        src={`/renders/${name}-480.webp`}
        width={960}
        height={720}
        alt=""
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
        draggable={false}
        className={className}
      />
    </picture>
  );
}

function isPhoto(url: string | null | undefined): url is string {
  return /^(?:https?:\/\/|\/)/.test(url?.trim() ?? "");
}

type ArtworkProps = {
  src?: string | null;
  alt: string;
  /** Si no se pasa, se deduce del texto alternativo (el nombre del negocio) */
  category?: BusinessCategory;
  /** sm: miniatura · card: dentro de una tarjeta 4:3 · cover: portada ancha */
  size?: "sm" | "card" | "cover";
  className?: string;
  priority?: boolean;
};

const SIZES = { sm: "48px", card: "(min-width: 560px) 313px, 80vw", cover: "(min-width: 900px) 620px, 100vw" } as const;

export function Artwork({ src, alt, category, size = "card", className = "", priority = false }: ArtworkProps) {
  const [failed, setFailed] = useState(false);
  const own = objectName(src);
  const photo = !own && !failed && isPhoto(src);
  const name = own ?? objectName(artFor(category ?? detectCategory(alt), [alt])) ?? "deportes-1";
  const box = size === "sm" ? "h-12 w-12 shrink-0 rounded-[12px]" : "h-full w-full";

  return (
    <div {...(alt ? { role: "img", "aria-label": alt } : { "aria-hidden": true })} className={`relative overflow-hidden ${box} ${className}`} style={photo ? undefined : objectBackground(name)}>
      {photo ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt=""
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            onError={() => setFailed(true)}
            // Si la foto falló antes de que React llegara, el aviso ya pasó: se comprueba al montar.
            ref={(image) => {
              if (image?.complete && image.naturalWidth === 0) setFailed(true);
            }}
            className={`h-full w-full object-cover ${size === "sm" ? "" : "bk-hero-art"}`}
          />
          {size === "sm" ? null : <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-black/15" />}
        </>
      ) : (
        <ObjectImage
          name={name}
          sizes={SIZES[size]}
          priority={priority}
          className={`bk-object ${size === "sm" ? "scale-[1.15]" : "bk-hero-art"} ${size === "cover" ? "absolute inset-y-0 left-1/2 h-full w-auto max-w-none -translate-x-1/2" : "absolute inset-0 h-full w-full object-cover"}`}
        />
      )}
    </div>
  );
}
