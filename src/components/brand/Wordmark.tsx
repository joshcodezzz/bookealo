/**
 * «Bookealo» con el sol y la luna en las dos oes: de día o de noche, se reserva.
 * El texto real va en el enlace que lo contiene (aria-label); esto es solo el dibujo.
 */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`display inline-flex items-center whitespace-nowrap ${className}`} style={{ letterSpacing: "-0.045em" }}>
      B
      <svg viewBox="0 0 100 100" className="mx-[0.035em] h-[0.6em] overflow-visible w-[0.6em] translate-y-[0.085em]">
        <circle cx="50" cy="50" r="49" fill="#ffb648" />
        <circle cx="50" cy="50" r="49" fill="url(#bk-sun)" />
      </svg>
      <svg viewBox="0 0 100 100" className="mr-[0.04em] h-[0.6em] overflow-visible w-[0.6em] translate-y-[0.085em]">
        <circle cx="50" cy="50" r="49" className="wm-shade" />
        <path d="M50 1a49 49 0 1 0 0 98 62 62 0 0 1 0-98Z" className="wm-lit" />
      </svg>
      kealo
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
