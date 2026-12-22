import type { ReactNode } from "react";
import type { BookingStatus } from "@/types/database";

type BadgeTone =
  | "neutral"
  | "pending"
  | "confirmed"
  | "blocked"
  | "cancelled"
  | "accent"
  | "info";

type BadgeProps = {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
};

const toneStyles: Record<BadgeTone, string> = {
  neutral: "bg-ink/[0.06] text-ink/80 border-line",
  pending: "bg-warn/[0.16] text-warn border-warn/20",
  confirmed: "bg-good/[0.14] text-good border-good/20",
  blocked: "bg-violet/[0.16] text-violet border-violet/20",
  cancelled: "bg-bad/[0.16] text-bad border-bad/20",
  accent: "bg-accent text-onaccent border-transparent",
  info: "bg-info/[0.14] text-info border-info/20",
};

export function Badge({
  tone = "neutral",
  children,
  className = "",
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.02em] leading-tight ${toneStyles[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

const statusLabelMap: Record<BookingStatus, string> = {
  pending: "Pendiente",
  confirmed: "Confirmada",
  blocked: "Bloqueado",
  cancelled: "Cancelada",
};

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  return <Badge tone={status}>{statusLabelMap[status]}</Badge>;
}
