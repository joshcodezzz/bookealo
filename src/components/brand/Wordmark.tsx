import type { ReactNode } from "react";

/**
 * «Bookealo» con el sol y la luna en las dos oes: de día o de noche, se reserva.
 */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`display inline-flex items-center whitespace-nowrap ${className}`} style={{ letterSpacing: "-0.045em" }}>
      B
      <O className="mx-[0.035em]">
        <circle cx="50" cy="50" r="49" fill="#ffb648" />
        <circle cx="50" cy="50" r="49" fill="url(#bk-sun)" />
      </O>
      <O className="mr-[0.04em]">
        <circle cx="50" cy="50" r="49" className="wm-shade" />
        <path d="M50 1a49 49 0 1 0 0 98 62 62 0 0 1 0-98Z" className="wm-lit" />
      </O>
      kealo
    </span>
  );
}

/** El dibujo tapa una «o» de verdad: al copiar, buscar o escuchar el logo se lee «Bookealo». */
function O({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span className={`relative inline-block h-[0.6em] w-[0.6em] translate-y-[0.085em] ${className}`}>
      <span className="absolute inset-0 overflow-hidden text-transparent">o</span>
      <svg aria-hidden="true" viewBox="0 0 100 100" className="relative block h-full w-full overflow-visible">
        {children}
      </svg>
    </span>
  );
}

/** Degradado del sol, una sola vez por página. */
export function WordmarkDefs() {
  return (
    <svg aria-hidden="true" width="0" height="0" className="absolute">
      <radialGradient id="bk-sun" cx="0.35" cy="0.3" r="0.9">
        <stop offset="0" stopColor="#ffe3a3" />
        <stop offset="0.55" stopColor="#ffb648" stopOpacity="0" />
        <stop offset="1" stopColor="#f47b3c" />
      </radialGradient>
    </svg>
  );
}
