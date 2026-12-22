import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  subtitle?: string;
  action?: ReactNode;
};

export function PageHeader({ title, subtitle, action }: PageHeaderProps) {
  return (
    <header className="mb-9 flex flex-wrap items-end justify-between gap-5 min-[900px]:mb-11">
      <div className="max-w-[46rem]">
        <h1 className="display text-[clamp(32px,4.6vw,56px)]">{title}</h1>
        {subtitle && <p className="mt-4 max-w-[60ch] text-pretty text-[17px] text-sub">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}
