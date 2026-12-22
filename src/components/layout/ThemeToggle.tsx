"use client";

import { useSyncExternalStore } from "react";

/** Colores de la barra del navegador en el teléfono para cada modo. */
const THEME_COLOR = { dark: "#000000", light: "#f5f5f7" } as const;
const STORAGE_KEY = "bk-theme";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

const isLight = () => document.documentElement.dataset.theme === "light";

/**
 * Cambia entre modo noche (predeterminado) y modo día. La elección se guarda en este
 * navegador; el guion de layout.tsx la aplica antes de pintar para que no parpadee.
 */
export function ThemeToggle() {
  const light = useSyncExternalStore(subscribe, isLight, () => false);

  const toggle = () => {
    const root = document.documentElement;
    const next = light ? "dark" : "light";
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce) root.classList.add("bk-theme-anim");
    if (next === "light") root.dataset.theme = "light";
    else delete root.dataset.theme;
    try {
      localStorage.setItem(STORAGE_KEY, next);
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
      className="bk-tx relative grid h-[30px] w-[30px] cursor-pointer place-items-center rounded-full border border-white/10 bg-[#161618] text-[#86868b] before:absolute before:-inset-[7px] before:content-[''] hover:bg-[#1f1f22] hover:text-[#f5f5f7]"
    >
      {light ? (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
          <path d="M20.3 14.6A8.5 8.5 0 0 1 9.4 3.7a.6.6 0 0 0-.8-.7A9.5 9.5 0 1 0 21 15.4a.6.6 0 0 0-.7-.8Z" />
        </svg>
      ) : (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        >
          <circle cx="12" cy="12" r="4.2" />
          <path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
        </svg>
      )}
    </button>
  );
}
