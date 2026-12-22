"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { BookingHost } from "@/components/booking/BookingHost";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { NextBookingBar, type NextBooking } from "@/components/layout/NextBookingBar";
import { TabBar } from "@/components/layout/TabBar";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { useSavedTickets } from "@/lib/client/guest";
import { useNow } from "@/lib/client/now";
import { useRoutePath } from "@/lib/client/route";
import { useSession } from "@/lib/client/session";

/** Marco común. La sesión se lee en el navegador: así las páginas públicas pueden ser estáticas. */
export function AppShell({ year, children }: { year: number; children: ReactNode }) {
  const pathname = useRoutePath();
  const { session } = useSession();
  const now = useNow();
  const ticket = useSavedTickets().find((t) => t.start > now);

  if (pathname === "/login" || pathname === "/registro") {
    return (
      <div className="min-h-dvh bg-black text-[#f5f5f7]">
        <header className="bk-glass-nav sticky top-0 z-30 border-b border-white/10 pt-[var(--sat)]">
          <div className="mx-auto flex h-[56px] max-w-[1080px] items-center justify-between px-6 min-[900px]:h-[60px] min-[900px]:px-10">
            <Link href="/" className="bk-hit text-[19px] font-semibold tracking-[-0.03em] text-[#f5f5f7] min-[900px]:text-[20px]">
              Bookealo
            </Link>
            <div className="flex items-center gap-4">
              <ThemeToggle />
              <Link href="/" className="bk-tx bk-hit text-[14px] text-[#86868b] hover:text-[#f5f5f7]">
                Explorar
              </Link>
            </div>
          </div>
        </header>
        <main className="mx-auto flex max-w-[440px] flex-col px-6 pb-[calc(48px+var(--sab))] pt-12 min-[900px]:pt-20">{children}</main>
      </div>
    );
  }

  // Con cuenta manda la próxima reserva de la cuenta; sin cuenta, la guardada en este dispositivo.
  const next: NextBooking | null =
    session?.role === "customer" && session.next
      ? { href: "/mis-reservas", business: session.next.businessName, service: session.next.serviceName, cover: session.next.cover, start: Date.parse(session.next.startTime) / 1000 }
      : !session && ticket
        ? { href: `/reserva/${ticket.id}`, business: ticket.business, service: ticket.service, cover: ticket.cover ?? null, start: ticket.start }
        : null;
  const showNext = next !== null && pathname !== "/mis-reservas" && !pathname.startsWith("/reserva/");

  return (
    <div className="min-h-dvh bg-black text-[#f5f5f7]">
      <Header pathname={pathname} session={session} />
      {/* La portada llega de borde a borde; las demás páginas van en una columna centrada. */}
      <main className={pathname === "/" ? "" : "mx-auto max-w-[1024px] px-6 pb-16 pt-10 min-[900px]:px-[22px] min-[900px]:pb-28 min-[900px]:pt-20"}>{children}</main>
      <Footer session={session} year={year} raised={showNext} />
      {showNext && <NextBookingBar booking={next} />}
      <TabBar pathname={pathname} session={session} />
      <BookingHost />
    </div>
  );
}
