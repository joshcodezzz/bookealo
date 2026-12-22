"use client";

import type { ReactNode } from "react";
import { useRoutePath } from "@/lib/client/route";

/** Páginas que manejan su propio ancho; las demás van en una columna de lectura. */
const FULL = /^\/(?:$|buscar|login|registro|negocios\/|categoria\/|reserva\/)/;

export function Frame({ children }: { children: ReactNode }) {
  const pathname = useRoutePath();
  return (
    <main id="contenido" className={FULL.test(pathname) ? "" : "mx-auto w-full max-w-[1080px] px-5 pb-20 pt-10 min-[900px]:px-10 min-[900px]:pb-28 min-[900px]:pt-16"}>
      {children}
    </main>
  );
}
