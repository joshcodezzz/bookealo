"use client";

import Link from "next/link";
import { Artwork } from "@/components/ui/Artwork";
import { useNow } from "@/lib/client/now";
import { dayLabel, formatMinute, momentAt } from "@/lib/when";

export type NextBooking = { href: string; business: string; service: string; cover: string | null; start: number };

/** La próxima reserva, siempre a un toque: con cuenta o hecha sin cuenta en este dispositivo. */
export function NextBookingBar({ booking }: { booking: NextBooking }) {
  const now = useNow();
  if (!now) return null;
  const at = momentAt(booking.start * 1000);
  const today = momentAt(now * 1000).date;
  return (
    <div className="fixed inset-x-4 bottom-[calc(var(--sab)+74px)] z-25 min-[900px]:bottom-7 min-[900px]:left-auto min-[900px]:right-7 min-[900px]:w-[360px]">
      <Link href={booking.href} className="bk-glass bk-tx flex w-full items-center gap-3 rounded-[18px] py-2 pl-2 pr-4 shadow-[0_12px_36px_rgba(0,0,0,0.65)] hover:border-white/20">
        <Artwork src={booking.cover} alt="" size="sm" className="!h-11 !w-11" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-semibold tracking-[-0.01em] text-[#f5f5f7]">
            {booking.service}, {booking.business}
          </span>
          <span className="block truncate text-[14px] text-[#86868b] tabular-nums">
            {dayLabel(at.date, today)}, {formatMinute(at.minute)}
          </span>
        </span>
        <span className="shrink-0 text-[14px] font-medium text-[#2997ff]">Ver</span>
      </Link>
    </div>
  );
}
