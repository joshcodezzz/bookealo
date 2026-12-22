"use client";

import { useSelectedLayoutSegments } from "next/navigation";

/**
 * La ruta actual según el árbol de rutas, para el marco común (cabecera, ancho, barra inferior).
 *
 * No usar `usePathname()` ahí: cuando Vercel rehace la portada en segundo plano la pide como «/index», el
 * marco sale con las clases de otra página y React no corrige clases distintas al hidratar. El árbol de
 * rutas sí es siempre el correcto. Solo sirve en componentes que cuelgan del layout principal.
 */
export function useRoutePath(): string {
  return `/${useSelectedLayoutSegments().join("/")}`;
}
