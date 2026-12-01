"use client";

import { useEffect } from "react";

/**
 * Movimiento al hacer scroll, al estilo apple.com.
 *
 * Los elementos marcados con `data-reveal` aparecen (suben, se enfocan y se asientan)
 * cuando entran en pantalla. Si varios entran a la vez, se escalonan.
 *
 * Es una mejora progresiva: el contenido solo se oculta después de que este
 * componente arranca (clase `bk-js` en <html>), así que sin JavaScript, o si algo
 * falla, todo se ve normal. Con «reducir movimiento» activado no hace nada.
 */

const STAGGER_MS = 60;
const MAX_STAGGER = 5;

function isRendered(el: Element) {
  // Falso mientras el elemento está en un contenedor oculto (por ejemplo, contenido
  // que el servidor envió por streaming y todavía no se colocó en su sitio).
  return el.getClientRects().length > 0;
}

export function MotionObserver() {
  useEffect(() => {
    const root = document.documentElement;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduce.matches || !("IntersectionObserver" in window)) return;

    const reveal = (el: Element, index: number) => {
      (el as HTMLElement).style.setProperty("--rd", `${Math.min(index, MAX_STAGGER) * STAGGER_MS}ms`);
      el.setAttribute("data-in", "go");
      io.unobserve(el);
    };

    const io = new IntersectionObserver(
      (entries) => {
        let index = 0;
        for (const entry of entries) {
          if (!entry.isIntersecting || entry.target.hasAttribute("data-in")) continue;
          reveal(entry.target, index);
          index += 1;
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0 },
    );

    const track = (el: Element) => {
      if (!el.hasAttribute("data-in")) io.observe(el);
    };

    // Lo que ya está a la vista al cargar se queda como está: no se oculta ni se anima.
    const viewport = window.innerHeight;
    document.querySelectorAll("[data-reveal]").forEach((el) => {
      if (isRendered(el) && el.getBoundingClientRect().top < viewport) el.setAttribute("data-in", "now");
    });
    root.classList.add("bk-js");
    document.querySelectorAll("[data-reveal]").forEach(track);

    // Red de seguridad: nada que esté a la vista puede quedarse oculto.
    let sweepTimer: number | undefined;
    const sweep = () => {
      const height = window.innerHeight;
      let index = 0;
      document.querySelectorAll("[data-reveal]:not([data-in])").forEach((el) => {
        if (!isRendered(el)) return;
        const rect = el.getBoundingClientRect();
        if (rect.top < height && rect.bottom > 0) {
          reveal(el, index);
          index += 1;
        }
      });
    };
    const scheduleSweep = (delay: number) => {
      window.clearTimeout(sweepTimer);
      sweepTimer = window.setTimeout(sweep, delay);
    };

    // Contenido que llega o se va después (navegación, filtros, «ver todas»).
    const mo = new MutationObserver((mutations) => {
      let added = false;
      for (const mutation of mutations) {
        mutation.removedNodes.forEach((node) => {
          if (!(node instanceof Element)) return;
          if (node.hasAttribute("data-reveal")) io.unobserve(node);
          node.querySelectorAll("[data-reveal]").forEach((el) => io.unobserve(el));
        });
        mutation.addedNodes.forEach((node) => {
          if (!(node instanceof Element)) return;
          if (node.hasAttribute("data-reveal")) track(node);
          node.querySelectorAll("[data-reveal]").forEach(track);
          added = true;
        });
      }
      if (added) scheduleSweep(900);
    });
    mo.observe(document.body, { childList: true, subtree: true });

    // La barra superior se vuelve más sólida al bajar.
    let ticking = false;
    const onScroll = () => {
      scheduleSweep(500);
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        root.toggleAttribute("data-scrolled", window.scrollY > 8);
        ticking = false;
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      io.disconnect();
      mo.disconnect();
      window.clearTimeout(sweepTimer);
      window.removeEventListener("scroll", onScroll);
      root.classList.remove("bk-js");
      root.removeAttribute("data-scrolled");
    };
  }, []);

  return null;
}
