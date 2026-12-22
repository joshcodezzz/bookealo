import type { NextConfig } from "next";

// Cabeceras de seguridad para todas las páginas.
const securityHeaders = [
  // Nadie puede meter Bookealo dentro de otra página (evita engaños tipo clickjacking).
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
  // El navegador no adivina tipos de archivo.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Al salir hacia otro sitio solo se comparte el dominio, nunca la ruta (que puede llevar ids).
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Bookealo no usa cámara, micrófono ni ubicación.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  // Siempre por HTTPS.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

// Solo se optimizan las fotos de nuestro propio almacenamiento.
const storage = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL("/storage/v1/object/public/**", process.env.NEXT_PUBLIC_SUPABASE_URL) : null;

const nextConfig: NextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: storage ? [storage] : [],
    minimumCacheTTL: 2678400,
  },
  // Direcciones en inglés que los agentes buscan para verificar el negocio: muestran la misma página.
  async rewrites() {
    return [
      { source: "/about", destination: "/acerca" },
      { source: "/contact", destination: "/contacto" },
      { source: "/privacy", destination: "/privacidad" },
      { source: "/terms", destination: "/terminos" },
      // Instrucciones para agentes (formato llmstxt.org).
      { source: "/llms.txt", destination: "/api/agent/llms" },
    ];
  },
  async headers() {
    // Las páginas públicas responden HTML o Markdown según Accept (ver src/proxy.ts).
    const varyAccept = [{ key: "Vary", value: "Accept" }];
    return [
      { source: "/:path*", headers: securityHeaders },
      // Portadas y textura del cielo: nombres fijos, casi nunca cambian.
      { source: "/:folder(renders|sky)/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=31536000" }] },
      ...["/", "/acerca", "/contacto", "/privacidad", "/terminos", "/publicar", "/about", "/contact", "/privacy", "/terms", "/negocios/:id", "/categoria/:slug"].map(
        (source) => ({ source, headers: varyAccept }),
      ),
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
