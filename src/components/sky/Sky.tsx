"use client";

import { useEffect, useRef } from "react";
import type { SkyRenderer } from "@/components/sky/sky-gl";
import { momentAt } from "@/lib/when";

type SkyProps = {
  /** Hora del cielo en minutos; null = la hora actual de Panamá */
  minute?: number | null;
  className?: string;
};

const FRAME = 1000 / 30;

function loadImage(src: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.decoding = "async";
  image.src = src;
  return image.decode().then(() => image);
}

/**
 * La bahía en vivo. Primero se ve un degradado del color exacto de esta hora (lo pone el guion de
 * layout.tsx antes de pintar) y, cuando la página ya terminó de cargar, aparece encima el dibujo.
 * Se detiene fuera de pantalla, en segundo plano y con movimiento reducido; si el equipo va lento,
 * baja su resolución en vez de trabar la página.
 */
export function Sky({ minute = null, className = "" }: SkyProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wanted = useRef<number | null>(minute);
  const wake = useRef<() => void>(() => undefined);

  useEffect(() => {
    wanted.current = minute;
    wake.current();
  }, [minute]);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let sky: SkyRenderer | null = null;
    let frame = 0;
    let visible = true;
    let stopped = false;
    let last = 0;
    let shown = wanted.current ?? momentAt(Date.now()).minute;
    let slow = 0;
    let quality = 1.5;
    const started = performance.now();

    const target = () => wanted.current ?? ((Date.now() - 18e6) / 60000) % 1440;

    const draw = (time: number) => {
      frame = 0;
      if (!sky || stopped || !visible || document.hidden) return;
      const elapsed = time - last;
      if (elapsed < FRAME - 2 && !still) {
        frame = requestAnimationFrame(draw);
        return;
      }
      last = time;
      // Al saltar de una hora a otra el cielo pasa por todas las del medio, como un time-lapse.
      const gap = target() - shown;
      shown = still || Math.abs(gap) < 0.4 ? target() : shown + gap * (1 - Math.exp(-Math.min(elapsed, 80) / 170));
      const before = performance.now();
      sky.draw(shown, still ? 0 : (time - started) / 1000);
      if (performance.now() - before > 14 || elapsed > 90) slow += 1;
      if (slow === 12 && quality > 0.75) {
        quality -= 0.375;
        slow = 0;
        element.dataset.dpr = String(quality);
        sky.setMaxDpr(quality);
      }
      if (!still || Math.abs(gap) >= 0.4) frame = requestAnimationFrame(draw);
    };
    const start = () => {
      if (!frame && sky && !stopped) frame = requestAnimationFrame(draw);
    };
    wake.current = start;

    const boot = async () => {
      const small = window.innerWidth * Math.min(window.devicePixelRatio, 1.5) < 1500;
      const size = small ? 1024 : 2048;
      const [{ createSky }, atlas] = await Promise.all([
        import("@/components/sky/sky-gl"),
        loadImage(`/sky/bahia-${size}.avif`).catch(() => loadImage("/sky/bahia-1024.webp")),
      ]);
      if (stopped) return;
      const ready = await createSky(element, atlas, { maxDpr: quality });
      if (!ready) return;
      if (stopped) return ready.dispose();
      sky = ready;
      sky.draw(shown, 0);
      element.style.opacity = "1";
      start();
    };

    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    let handle = 0;
    const schedule = () => {
      const idle = window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 200));
      handle = idle(() => void boot().catch(() => undefined), { timeout: 1500 }) as number;
    };
    if (!connection?.saveData) {
      if (document.readyState === "complete") schedule();
      else window.addEventListener("load", schedule, { once: true });
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
    });
    observer.observe(element);
    const resize = new ResizeObserver(() => {
      sky?.resize();
      if (still) sky?.draw(shown, 0);
    });
    resize.observe(element);
    document.addEventListener("visibilitychange", start);
    // Con movimiento reducido el cielo cambia solo al pasar los minutos.
    const minuteTimer = still ? window.setInterval(start, 60_000) : 0;

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      window.removeEventListener("load", schedule);
      (window.cancelIdleCallback ?? window.clearTimeout)(handle);
      window.clearInterval(minuteTimer);
      document.removeEventListener("visibilitychange", start);
      observer.disconnect();
      resize.disconnect();
      sky?.dispose();
    };
  }, []);

  return (
    <div aria-hidden="true" className={`sky-base ${className}`}>
      <canvas ref={canvas} className="absolute inset-0 h-full w-full opacity-0 transition-opacity duration-700" />
    </div>
  );
}
