"use client";

import Link from "next/link";
import type { MouseEvent } from "react";
import { isActive, tabNav, type NavItem } from "@/components/layout/nav";
import { focusSearch, resetHome } from "@/lib/client/home-store";
import type { SessionInfo } from "@/lib/session-types";

/** Barra inferior del teléfono. */
export function TabBar({ pathname, session }: { pathname: string; session: SessionInfo | null }) {
  const onClick = (item: NavItem) => (event: MouseEvent) => {
    if (item.href === "/") resetHome();
    // «Buscar» lleva el cursor a la caja si ya se está en la portada.
    if (item.href === "/#buscar" && focusSearch()) event.preventDefault();
  };

  return (
    <nav aria-label="Navegación móvil" className="bk-glass fixed inset-x-0 bottom-0 z-30 flex border-x-0 border-b-0 px-2 pb-[calc(var(--sab)+8px)] pt-2 min-[900px]:hidden">
      {tabNav(session).map((item) => {
        const active = isActive(pathname, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onClick(item)}
            aria-current={active ? "page" : undefined}
            className={`relative flex min-h-[46px] flex-1 flex-col items-center justify-center gap-[3px] text-[12px] font-medium transition-colors duration-300 active:opacity-60 ${active ? "text-[#f5f5f7]" : "text-[#86868b]"}`}
          >
            <span className="relative">
              {item.icon}
              {item.badge ? <span className="absolute -right-2.5 -top-1.5 grid min-w-[18px] place-items-center rounded-full bg-[#0071e3] px-1 text-[11px] font-semibold leading-[18px] text-white tabular-nums">{item.badge}</span> : null}
            </span>
            {item.short ?? item.label}
          </Link>
        );
      })}
    </nav>
  );
}
