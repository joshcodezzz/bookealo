"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { useBookingTarget, warmBooking } from "@/lib/client/booking-store";

const BookingSheet = dynamic(() => import("@/components/booking/BookingSheet").then((m) => m.BookingSheet), { ssr: false });

/** Una sola hoja de reserva para toda la app. Se descarga en un rato libre, no con la página. */
export function BookingHost() {
  const target = useBookingTarget();
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 2500));
    const handle = idle(() => warmBooking(), { timeout: 6000 });
    return () => (window.cancelIdleCallback ?? window.clearTimeout)(handle);
  }, []);
  return target ? <BookingSheet key={`${target.service.id}-${target.slot?.date}-${target.slot?.minute}`} target={target} /> : null;
}
