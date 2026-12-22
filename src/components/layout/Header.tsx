"use client";

import Link from "next/link";
import { logoutAction } from "@/actions/auth";
import { HOME_BY_ROLE, headerNav, isActive } from "@/components/layout/nav";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { LogOutIcon } from "@/components/ui/Icons";
import { resetHome } from "@/lib/client/home-store";
import type { SessionInfo } from "@/lib/session-types";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}` : (parts[0] ?? "U").slice(0, 2)).toUpperCase();
}

/** Barra superior de cristal, fija en escritorio y teléfono. */
export function Header({ pathname, session }: { pathname: string; session: SessionInfo | null }) {
  return (
    <header className="bk-glass-nav sticky top-0 z-30 border-b border-white/10 pt-[var(--sat)]">
      <div className="mx-auto flex h-[48px] max-w-[1024px] items-center justify-between gap-6 px-6 min-[900px]:px-[22px]">
        {/* El logo lleva siempre a la portada completa, sea cual sea el rol. */}
        <Link
          href="/"
          onClick={resetHome}
          aria-label="Bookealo, ir al inicio"
          className="bk-hit text-[19px] font-semibold tracking-[-0.03em] text-[#f5f5f7] opacity-90 transition-opacity hover:opacity-100"
        >
          Bookealo
        </Link>

        <nav aria-label="Navegación principal" className="hidden items-center gap-8 text-[14px] tracking-[-0.01em] min-[900px]:flex">
          {headerNav(session).map((item) => {
            const active = isActive(pathname, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={item.href === "/" ? resetHome : undefined}
                aria-current={active ? "page" : undefined}
                className={`bk-hit inline-flex items-center gap-2 transition-colors duration-300 ${active ? "text-[#f5f5f7]" : "text-[#f5f5f7]/75 hover:text-[#f5f5f7]"}`}
              >
                {item.label}
                {item.badge ? (
                  <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-[#0071e3] px-1.5 py-0.5 text-[12px] font-semibold leading-none text-white tabular-nums">{item.badge}</span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          <ThemeToggle />
          {session ? (
            <>
              <Link
                href={session.role === "customer" ? "/perfil" : HOME_BY_ROLE[session.role]}
                aria-label={`Mi cuenta: ${session.name}`}
                className="bk-tx bk-hit inline-flex h-[30px] items-center gap-2 rounded-full border border-white/10 bg-[#161618] pl-1.5 pr-1.5 text-[14px] font-medium text-[#f5f5f7] hover:bg-[#1f1f22] sm:pr-3"
              >
                <span className="grid h-6 w-6 place-items-center rounded-full bg-white/10 text-[11px] font-semibold text-[#f5f5f7]">{initials(session.name)}</span>
                <span className="hidden max-w-[140px] truncate sm:inline">{session.name}</span>
              </Link>
              <form action={logoutAction}>
                <button
                  type="submit"
                  aria-label="Cerrar sesión"
                  title="Cerrar sesión"
                  className="bk-tx bk-hit grid h-[30px] w-[30px] cursor-pointer place-items-center rounded-full border border-white/10 bg-[#161618] text-[#86868b] hover:bg-[#1f1f22] hover:text-[#f5f5f7]"
                >
                  <LogOutIcon className="h-4 w-4" />
                </button>
              </form>
            </>
          ) : (
            <>
              {/* Entrar es para quien ya tiene cuenta. No va en azul: para reservar no hace falta. */}
              <Link href="/login" className="guest-only bk-tx bk-hit inline-flex h-[30px] items-center rounded-full border border-white/15 px-3.5 text-[14px] font-medium text-[#f5f5f7] hover:bg-white/[0.06]">
                Iniciar sesión
              </Link>
              <span aria-hidden="true" className="member-only h-[30px] w-[70px] rounded-full bg-white/[0.06]" />
            </>
          )}
        </div>
      </div>
    </header>
  );
}
