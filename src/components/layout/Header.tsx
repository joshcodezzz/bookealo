"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { logoutAction } from "@/actions/auth";
import { Wordmark } from "@/components/brand/Wordmark";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { useRoutePath } from "@/lib/client/route";
import { useSession } from "@/lib/client/session";
import { HOME_BY_ROLE, isActive, navFor } from "@/lib/nav";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "")).toUpperCase() || "TÚ";
}

/** Páginas que abren con el cielo: la barra va encima, transparente, hasta que se baja. */
const OVER_SKY = new Set(["/", "/login", "/registro"]);

export function Header() {
  const pathname = useRoutePath();
  const { session } = useSession();
  const overSky = OVER_SKY.has(pathname);
  const [passed, setPassed] = useState(false);

  useEffect(() => {
    if (!overSky) return;
    const hero = document.getElementById("cielo");
    if (!hero) return;
    const observer = new IntersectionObserver(([entry]) => setPassed(!entry.isIntersecting), { rootMargin: "-64px 0px 0px 0px" });
    observer.observe(hero);
    return () => observer.disconnect();
  }, [overSky, pathname]);

  const clear = overSky && !passed;
  const items = navFor(session);

  return (
    <header
      className={`sticky top-0 z-40 h-[calc(var(--header)+var(--sat))] pt-[var(--sat)] transition-[background-color,color,border-color] duration-300 ${
        overSky ? "-mb-[calc(var(--header)+var(--sat))]" : ""
      } ${clear ? "border-b border-transparent text-white" : "bk-glass-nav border-b border-line text-ink"}`}
    >
      <div className="wrap flex h-[var(--header)] items-center justify-between gap-6">
        <Link href="/" aria-label="Bookealo, ir al inicio" className="bk-hit shrink-0 text-[21px]">
          <Wordmark />
        </Link>

        <nav aria-label="Navegación principal" className="hidden items-center gap-7 text-[15px] min-[900px]:flex">
          {items.map((item) => {
            const active = isActive(pathname, item);
            return (
              <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={`bk-hit inline-flex items-center gap-2 underline-offset-[0.35em] ${active ? "font-semibold" : "hover:underline"}`}>
                {item.label}
                {item.badge ? <span className="num rounded-full bg-current/15 px-2 text-[13px] font-semibold leading-[20px]">{item.badge}</span> : null}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5">
          <ThemeToggle />
          {session ? (
            <>
              <Link href={session.role === "customer" ? "/perfil" : HOME_BY_ROLE[session.role]} aria-label={`Mi cuenta: ${session.name}`} className="bk-tx bk-hit grid h-9 w-9 place-items-center rounded-full bg-current/12 text-[13px] font-semibold hover:bg-current/20">
                {initials(session.name)}
              </Link>
              <form action={logoutAction} className="max-[899px]:hidden">
                <button type="submit" className="bk-tx bk-hit h-9 rounded-full px-3 text-[14px] hover:bg-current/10">
                  Salir
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="guest-only bk-tx bk-hit inline-flex h-9 items-center rounded-full border border-current/35 px-4 text-[15px] font-medium hover:bg-current/10">
                Entrar
              </Link>
              <span aria-hidden="true" className="member-only h-9 w-9 rounded-full bg-current/12" />
            </>
          )}
        </div>
      </div>
    </header>
  );
}
