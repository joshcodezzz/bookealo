import Link from "next/link";
import { CATEGORIES, CATEGORY_TONE, type BusinessCategory } from "@/lib/categories";

/**
 * De la mañana a la noche: cada foto lleva el color del cielo a una hora, y juntas arman el día.
 * Las fotos se encuadraron para esta pared: en las anchas el objeto va a la derecha y en las angostas
 * abajo, así el nombre nunca lo cruza.
 */
const WALL: { category: BusinessCategory; span: string; wide?: boolean; ink?: string; wash?: string }[] = [
  { category: "bienestar", span: "min-[900px]:col-span-3", wash: "linear-gradient(to bottom, rgb(240 188 178 / 0.5), rgb(240 188 178 / 0.34) 26%, transparent 56%)" },
  { category: "limpieza", span: "col-span-2 min-[900px]:col-span-5", wide: true },
  { category: "hogar", span: "min-[900px]:col-span-4" },
  { category: "mandaos", span: "col-span-2 min-[900px]:col-span-5", wide: true },
  { category: "clases", span: "min-[900px]:col-span-4" },
  { category: "mascotas", span: "min-[900px]:col-span-3" },
  { category: "belleza", span: "min-[900px]:col-span-3", ink: "#ffffff" },
  { category: "deportes", span: "min-[900px]:col-span-4" },
  { category: "talents", span: "col-span-2 min-[900px]:col-span-5", wide: true },
];

export function CategoryWall() {
  return (
    <section aria-labelledby="todo" className="wrap pt-20 min-[900px]:pt-28">
      <h2 id="todo" className="display max-w-[18ch] text-[clamp(28px,4vw,52px)]">
        Del amanecer a la noche, alguien puede
      </h2>
      <ul className="mt-6 grid grid-cols-2 gap-2 [grid-auto-flow:dense] min-[900px]:mt-9 min-[900px]:grid-cols-12 min-[900px]:gap-3">
        {WALL.map(({ category, span, wide, ink, wash }) => {
          const tone = CATEGORY_TONE[category];
          const info = CATEGORIES[category];
          const [width, art] = [wide ? 1082 : 784, `/renders/pared-${category}`];
          // Ancho al que se dibuja la foto dentro del recorte, no el de la pieza.
          const sizes = wide ? "(min-width: 900px) 541px, 356px" : "(min-width: 900px) 392px, 258px";
          return (
            <li key={category} className={span}>
              <Link href={`/categoria/${category}`} className="group/tile relative block h-[210px] overflow-hidden rounded-[14px] min-[900px]:h-[320px]" style={{ background: tone.field, color: ink ?? tone.ink }}>
                <picture>
                  <source type="image/avif" srcSet={`${art}-s.avif ${width / 2}w, ${art}-l.avif ${width}w`} sizes={sizes} />
                  <img src={`${art}-l.webp`} width={width} height={640} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-bk group-hover/tile:scale-[1.03]" />
                </picture>
                {wash ? <span aria-hidden="true" className="absolute inset-0" style={{ background: wash }} /> : null}
                <span className={`relative block p-4 min-[900px]:p-5 ${wide ? "w-[52%] min-[900px]:w-[48%]" : ""}`}>
                  <span className="display block text-[22px] min-[900px]:text-[28px]">{info.short}</span>
                  <span className={`mt-1.5 block text-balance text-[14px] leading-snug min-[900px]:text-[16px] ${wide ? "" : "max-w-[25ch] max-[899px]:hidden"} ${category === "belleza" ? "min-[900px]:max-w-[17ch]" : ""}`}>{info.blurb}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
