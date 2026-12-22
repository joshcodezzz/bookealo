import type { ReactNode } from "react";
import { BookingHost } from "@/components/booking/BookingHost";
import { WordmarkDefs } from "@/components/brand/Wordmark";
import { Footer } from "@/components/layout/Footer";
import { Frame } from "@/components/layout/Frame";
import { Header } from "@/components/layout/Header";
import { TabBar } from "@/components/layout/TabBar";

/** Marco común. No lee la sesión en el servidor: así las páginas públicas pueden ser estáticas. */
export function AppShell({ year, children }: { year: number; children: ReactNode }) {
  return (
    <>
      <a href="#contenido" className="sr-only z-50 rounded-full bg-ink px-4 py-2 text-ground focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Saltar al contenido
      </a>
      <WordmarkDefs />
      <Header />
      <Frame>{children}</Frame>
      <Footer year={year} />
      <TabBar />
      <BookingHost />
    </>
  );
}
