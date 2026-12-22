import type { MetadataRoute } from "next";
import { CATEGORY_ORDER } from "@/lib/categories";
import { absoluteUrl } from "@/lib/site";

/** Fecha de la última revisión del contenido de las páginas fijas. */
export const STATIC_PAGES_UPDATED = "2026-12-22";

const STATIC_PAGES: { path: string; priority: number; updated: string }[] = [
  { path: "/", priority: 1, updated: STATIC_PAGES_UPDATED },
  { path: "/publicar", priority: 0.7, updated: STATIC_PAGES_UPDATED },
  { path: "/acerca", priority: 0.6, updated: STATIC_PAGES_UPDATED },
  { path: "/contacto", priority: 0.5, updated: STATIC_PAGES_UPDATED },
  { path: "/privacidad", priority: 0.3, updated: "2026-11-27" },
  { path: "/terminos", priority: 0.3, updated: "2026-11-27" },
];

const CATEGORY_PAGES = CATEGORY_ORDER.map((slug) => ({ path: `/categoria/${slug}`, priority: 0.8, updated: STATIC_PAGES_UPDATED }));

/** Entradas del sitemap: páginas fijas, categorías y cada negocio activo que no sea de demostración. */
export function sitemapEntries(businesses: { id: string; createdAt?: string | null; demo?: boolean }[]): MetadataRoute.Sitemap {
  const fixed = [...STATIC_PAGES, ...CATEGORY_PAGES].map((page) => ({
    url: absoluteUrl(page.path),
    lastModified: new Date(`${page.updated}T00:00:00.000Z`),
    changeFrequency: page.path === "/" || page.path.startsWith("/categoria/") ? ("daily" as const) : ("monthly" as const),
    priority: page.priority,
  }));
  const seen = new Set<string>();
  const listings = businesses
    .filter((b) => (b.demo || seen.has(b.id) ? false : (seen.add(b.id), true)))
    .map((b) => {
      const created = b.createdAt ? new Date(b.createdAt) : null;
      return {
        url: absoluteUrl(`/negocios/${b.id}`),
        ...(created && !Number.isNaN(created.getTime()) ? { lastModified: created } : {}),
        changeFrequency: "weekly" as const,
        priority: 0.8,
      };
    });
  return [...fixed, ...listings];
}
