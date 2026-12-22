import type { MetadataRoute } from "next";
import { getCatalog } from "@/lib/catalog";
import { sitemapEntries } from "@/lib/agent/sitemap";

// Se regenera como mucho cada hora con los negocios activos.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const catalog = await getCatalog();
  return sitemapEntries(catalog.businesses);
}
