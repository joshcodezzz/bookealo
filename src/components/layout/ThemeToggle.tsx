"use client";

import { useSyncExternalStore } from "react";
import { isDaytime } from "@/lib/sky";
import { momentAt } from "@/lib/when";

/** Colores de la barra del navegador en el teléfono para cada modo. */
const THEME_COLOR = { dark: "#070b1c", light: "#f6f9fc" } as const;
const STORAGE_KEY = "bk-theme";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

const isLight = () => document.documentElement.dataset.theme === "light";

/**
 * De día la página se ve de día y de noche, de noche (hora de Panamá). Este botón lo cambia a mano;
 * si se vuelve al que toca por la hora, queda otra vez en automático. El guion de layout.tsx lo
 * aplica antes de pintar para que no parpadee.
 */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const light = useSyncExternalStore(subscribe, isLight, () => false);

  const toggle = () => {
    const root = document.documentElement;
    const next = light ? "dark" : "light";
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce) root.classList.add("bk-theme-anim");
    if (next === "light") root.dataset.theme = "light";
    else delete root.dataset.theme;
    const automatic = isDaytime(momentAt(Date.now()).minute) ? "light" : "dark";
    try {
      if (next === automatic) localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Sin almacenamiento (modo privado): el modo dura hasta recargar.
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[next]);
    if (!reduce) window.setTimeout(() => root.classList.remove("bk-theme-anim"), 400);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={light}
      aria-label="Modo día"
      title={light ? "Cambiar a modo noche" : "Cambiar a modo día"}
      className={`bk-tx bk-hit grid h-9 w-9 place-items-center rounded-full hover:bg-current/10 ${className}`}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]">
        {light ? (
          <path fill="currentColor" d="M20.3 14.600A8.5 8.5 0 0 1 9.4 3.700a.6.6 0 0 0-.8-.7A9.5 9.5 0 1 0 21 15.400a.6.6 0 0 0-.7-.8Z" />
        ) : (
          <>
            <circle cx="12" cy="12" r="4.6" fill="currentColor" />
            <path d="M12 2.500v2.200M12 19.300v2.200M5.3 5.300l1.5 1.500M17.2 17.200l1.5 1.500M2.5 12h2.200M19.3 12h2.200M5.3 18.700l1.5-1.500M17.2 6.800l1.5-1.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </>
        )}
      </svg>
    </button>
  );
}
