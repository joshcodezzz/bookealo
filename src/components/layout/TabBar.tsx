"use client";

import Link from "next/link";
import { NavGlyph } from "@/components/layout/NavGlyph";
import { useRoutePath } from "@/lib/client/route";
import { useSession } from "@/lib/client/session";
import { isActive, navFor } from "@/lib/nav";

/** Barra inferior del teléfono, solo para quien tiene cuenta: es quien va y viene entre pantallas. */
export function TabBar() {
  const pathname = useRoutePath();
  const { session } = useSession();
  if (!session || pathname === "/login" || pathname === "/registro") return null;
  return (
    <>
      <div aria-hidden="true" className="h-[calc(68px+var(--sab))] min-[900px]:hidden" />
      <nav aria-label="Navegación" className="bk-glass-nav fixed inset-x-0 bottom-0 z-30 flex border-t border-line px-1 pb-[calc(var(--sab)+6px)] pt-1.5 min-[900px]:hidden">
        {navFor(session).map((item) => {
          const active = isActive(pathname, item);
          return (
            <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={`relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium active:opacity-60 ${active ? "text-ink" : "text-sub"}`}>
              <span className="relative">
                <NavGlyph name={item.icon} className="h-[22px] w-[22px]" />
                {item.badge ? <span className="num absolute -right-2.5 -top-1.5 grid min-w-[17px] place-items-center rounded-full bg-ink px-1 text-[10px] font-bold leading-[17px] text-ground">{item.badge}</span> : null}
              </span>
              {item.short}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
