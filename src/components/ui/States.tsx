import type { ReactNode } from "react";
import { Card } from "./Card";

type EmptyStateProps = {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
};

export function EmptyState({
  icon,
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[24px] border border-line bg-panel px-6 py-16 text-center">
      {icon && (
        <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl border border-line bg-raised text-xl text-sub">
          {icon}
        </div>
      )}
      <p className="text-[18px] font-semibold tracking-[-0.02em] text-ink">
        {title}
      </p>
      {description && (
        <p className="mt-2 max-w-md text-[14px] leading-relaxed text-sub">
          {description}
        </p>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

type ErrorStateProps = {
  title?: string;
  message: string;
  action?: ReactNode;
};

export function ErrorState({
  title = "Algo salió mal",
  message,
  action,
}: ErrorStateProps) {
  return (
    <Card className="border-bad/25 bg-bad/[0.1] p-6">
      <p className="text-[15px] font-semibold text-bad">{title}</p>
      <p className="mt-1.5 text-[14px] text-ink/75">{message}</p>
      {action && <div className="mt-4">{action}</div>}
    </Card>
  );
}

export function ListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="flex animate-pulse items-center gap-4 rounded-[20px] border border-line bg-panel p-4"
        >
          <div className="h-12 w-12 shrink-0 rounded-[12px] bg-raised" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-1/2 rounded bg-raised" />
            <div className="h-3 w-1/3 rounded bg-raised" />
          </div>
        </div>
      ))}
    </div>
  );
}
