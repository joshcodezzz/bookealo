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

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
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
