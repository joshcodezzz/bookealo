import Image from "next/image";
import type { CSSProperties } from "react";
import { CATEGORY_TONE, type BusinessCategory } from "@/lib/categories";

const WIDTHS = [320, 640, 1280] as const;

/** Las portadas propias viven en /renders/<nombre> en tres anchos; las demás son fotos subidas por el dueño. */
export function renderName(src: string | null): string | null {
  const match = /^\/renders\/([a-z0-9-]+)(?:\.\w+)?$/.exec(src ?? "");
  return match ? match[1] : null;
}

/** Fotos subidas a nuestro almacenamiento: se sirven ajustadas al tamaño de cada pantalla. */
const STORAGE = `${process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""}/storage/v1/object/public/`;

type CoverProps = {
  src: string | null;
  category: BusinessCategory;
  alt: string;
  /** Ancho en pantalla, como en <img sizes> */
  sizes: string;
  priority?: boolean;
  className?: string;
  style?: CSSProperties;
};

/**
 * Portada de un negocio. Mientras carga (o si no hay foto) queda el color de su categoría, así que
 * nunca hay un hueco gris ni un salto.
 */
export function Cover({ src, category, alt, sizes, priority = false, className = "", style }: CoverProps) {
  const name = renderName(src) ?? (src ? null : `${category}-1`);
  const image = `h-full w-full object-cover ${className}`;
  const shared = {
    alt,
    decoding: "async" as const,
    loading: priority ? ("eager" as const) : ("lazy" as const),
    ...(priority ? { fetchPriority: "high" as const } : {}),
    className: image,
  };
  return (
    <span className="relative block h-full w-full" style={{ background: CATEGORY_TONE[category].field, ...style }}>
      {name ? (
        <picture>
          <source type="image/avif" srcSet={WIDTHS.map((w) => `/renders/${name}-${w}.avif ${w}w`).join(", ")} sizes={sizes} />
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          <img src={`/renders/${name}-640.webp`} width={1280} height={960} {...shared} />
        </picture>
      ) : src?.startsWith(STORAGE) ? (
        <Image src={src} alt={alt} fill sizes={sizes} preload={priority} className={image} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
        <img src={src ?? undefined} {...shared} />
      )}
    </span>
  );
}
