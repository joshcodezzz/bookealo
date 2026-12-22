import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { CSSProperties } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { BOOT_SCRIPT } from "@/lib/boot-script";
import { SITE_DESCRIPTION, SITE_KEYWORDS, SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

// Una sola familia variable (peso y ancho), recortada a los caracteres que usa el sitio: 60 KB.
const sans = localFont({
  src: "./fonts/bookealo-sans.woff2",
  variable: "--font-bk",
  weight: "400 700",
  display: "swap",
  declarations: [{ prop: "font-stretch", value: "100% 125%" }],
  adjustFontFallback: "Arial",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: `${SITE_NAME}: reserva servicios por hora en Panamá`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: SITE_KEYWORDS,
  // La imagen la genera src/app/opengraph-image.tsx para todas las páginas.
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "es_PA",
    description: SITE_DESCRIPTION,
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#070b1c",
  colorScheme: "dark light",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-PA" className={sans.variable} style={{ "--font-bk-only": sans.style.fontFamily.split(",")[0] } as CSSProperties} suppressHydrationWarning>
      <head>
        {/* Hora de Panamá, modo día o noche y colores del cielo, antes de pintar el primer cuadro. */}
        <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
      </head>
      <body>
        <AppShell year={new Date().getFullYear()}>{children}</AppShell>
      </body>
    </html>
  );
}
