import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Pantallas con sesión o de uso interno: no tiene sentido indexarlas.
      disallow: ["/api/", "/panel", "/admin", "/mis-reservas", "/perfil", "/mensajes", "/pago-demo", "/reserva/"],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
