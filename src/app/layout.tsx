import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { AppShell } from "@/components/layout/AppShell";
import { SITE_DESCRIPTION, SITE_KEYWORDS, SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

// Inter, una sola variable de 48 KB servida desde aquí. En iPhone y Mac se usa la letra del sistema.
const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
  adjustFontFallback: "Arial",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: `${SITE_NAME}: reservas en línea en Panamá`,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: SITE_KEYWORDS,
  // La imagen de los enlaces compartidos es src/app/opengraph-image.jpg, para todas las páginas.
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "es_PA",
    description: SITE_DESCRIPTION,
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark light",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/**
 * Corre antes de pintar: aplica el modo día si la persona lo eligió y marca si hay sesión, para no
 * mostrar «Iniciar sesión» de más. Si el enlace ya trae una búsqueda, esconde la portada completa hasta
 * que el navegador la reemplace por los resultados.
 */
const BOOT_SCRIPT = `(function(){var d=document.documentElement;try{if(localStorage.getItem("bk-theme")==="light"){d.dataset.theme="light";var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content","#f5f5f7")}}catch(e){}if(/(?:^|; )sb-[^=]*-auth-token/.test(document.cookie))d.dataset.member="";if(location.pathname==="/"&&/[?&](?:q|zona|categoria|hoy)=/.test(location.search))d.dataset.filtro=""})()`;

// Este layout no puede leer cookies ni la sesión: si lo hace, todas las páginas dejan de ser estáticas
// y la primera visita vuelve a esperar al servidor. Quien visita se lee en el navegador (`useSession`).
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-PA" className={`${inter.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full bg-black text-[#f5f5f7]">
        <AppShell year={new Date().getFullYear()}>{children}</AppShell>
      </body>
    </html>
  );
}
