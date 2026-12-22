import type { ReactNode } from "react";
import { Artwork } from "@/components/ui/Artwork";
import { formatMinute, longDate, momentAt } from "@/lib/when";

/** La reserva como una tarjeta: qué es arriba, y la hora en grande debajo. */
export function TicketCard({ cover, start, badge, children }: { cover: string | null; start: number; badge?: ReactNode; children: ReactNode }) {
  const at = momentAt(start * 1000);
  return (
    <article className="mx-auto w-full max-w-[480px] overflow-hidden rounded-[28px] bg-[#1d1d1f]">
      <div className="aspect-[16/9] overflow-hidden">
        <Artwork src={cover} alt="" size="cover" priority />
      </div>
      <div className="p-6 min-[560px]:p-7">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[32px] font-semibold leading-[1.1] tracking-[-0.03em] text-[#f5f5f7] tabular-nums">{formatMinute(at.minute)}</p>
          {badge}
        </div>
        <p className="mt-1 text-[17px] text-[#f5f5f7]/85">{longDate(at.date)}</p>
        {children}
      </div>
    </article>
  );
}
