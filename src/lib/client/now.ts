"use client";

import { useSyncExternalStore } from "react";

/**
 * La hora actual en segundos, compartida por toda la página y actualizada cada minuto.
 * En el servidor (y en el primer dibujo del navegador) vale 0: las páginas son estáticas y no
 * pueden saber qué hora será cuando alguien las abra.
 */
let current = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function tick() {
  const now = Math.floor(Date.now() / 1000);
  current = now;
  listeners.forEach((listener) => listener());
  timer = setTimeout(tick, (60 - (now % 60)) * 1000 + 50);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    clearTimeout(timer);
    tick();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) clearTimeout(timer);
  };
}

function snapshot() {
  if (current === 0) current = Math.floor(Date.now() / 1000);
  return current;
}

export function useNow(): number {
  return useSyncExternalStore(subscribe, snapshot, () => 0);
}
