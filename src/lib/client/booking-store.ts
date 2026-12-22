"use client";

import { useSyncExternalStore } from "react";
import type { CatalogBusiness, CatalogService } from "@/lib/catalog-types";
import type { Slot } from "@/lib/slots";

/** Lo que se va a reservar. Cualquier botón de hora de la app abre la misma hoja con esto. */
export type BookingTarget = { business: CatalogBusiness; service: CatalogService; slot: Slot | null };

let target: BookingTarget | null = null;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((listener) => listener());

export function openBooking(next: BookingTarget) {
  target = next;
  emit();
}

export function closeBooking() {
  target = null;
  emit();
}

export function useBookingTarget(): BookingTarget | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => target,
    () => null,
  );
}

/** Descarga la hoja de reserva antes de que haga falta (al pasar por encima o en un rato libre). */
let warmed = false;
export function warmBooking() {
  if (warmed) return;
  warmed = true;
  void import("@/components/booking/BookingSheet");
}
