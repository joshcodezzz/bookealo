import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

/** Permite agregar Bookealo a la pantalla de inicio y abrirlo sin la barra del navegador. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: SITE_DESCRIPTION,
    lang: "es-PA",
    start_url: "/",
    display: "standalone",
    background_color: "#070b1c",
    theme_color: "#070b1c",
    categories: ["lifestyle", "business"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Buscar", url: "/buscar" },
      { name: "Mis reservas", url: "/mis-reservas" },
    ],
  };
}
