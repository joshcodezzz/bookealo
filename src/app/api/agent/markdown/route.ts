import { createClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import {
  MARKDOWN_CONTENT_TYPE,
  MARKDOWN_PATH_HEADER,
  aboutMarkdown,
  businessMarkdown,
  classifyMarkdownPath,
  contactMarkdown,
  homeMarkdown,
  legalMarkdown,
  notFoundMarkdown,
  publishMarkdown,
  type MarkdownPage,
} from "@/lib/agent/markdown";
import { getPublicCatalog } from "@/lib/catalog";
import { toCatalogBusinesses } from "@/lib/catalog-view";
import { resolveCategory } from "@/lib/categories";
import { absoluteUrl, siteContact } from "@/lib/site";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { parseAmenities, type Database } from "@/types/database";

/**
 * Versión en Markdown de las páginas públicas. El proxy reescribe aquí las peticiones con
 * `Accept: text/markdown` (la dirección que ve el agente no cambia). Solo lee datos públicos con la
 * clave publishable, igual que un visitante sin sesión.
 */

function respond(body: string, status: number, canonicalPath: string | null): Response {
  const headers = new Headers({
    "Content-Type": MARKDOWN_CONTENT_TYPE,
    Vary: "Accept",
    "Cache-Control": status === 200 ? "public, max-age=300" : "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  if (canonicalPath) headers.set("Link", `<${absoluteUrl(canonicalPath)}>; rel="canonical"`);
  return new Response(body, { status, headers });
}

async function pageMarkdown(page: MarkdownPage): Promise<string> {
  switch (page) {
    case "/": {
      const catalog = await getPublicCatalog();
      const listings = toCatalogBusinesses(catalog).map((b) => ({
        id: b.id,
        name: b.name,
        zone: b.zone,
        category: b.category,
        minPrice: b.minPrice,
        bookable: !b.listedOnly && b.serviceCount > 0,
      }));
      return homeMarkdown(listings);
    }
    case "/acerca":
      return aboutMarkdown();
    case "/contacto":
      return contactMarkdown(siteContact());
    case "/privacidad":
    case "/terminos":
      return legalMarkdown(page);
    case "/publicar":
      return publishMarkdown();
  }
}

async function loadBusiness(id: string) {
  const { url, publishableKey } = getSupabaseEnv();
  const supabase = createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: business } = await supabase
    .from("businesses")
    .select("id, name, zone, category, description, amenities, phone, maps_url, cancellation_policy, owner_id")
    .eq("id", id)
    .eq("is_active", true)
    .maybeSingle();
  if (!business) return null;

  const { data: services } = await supabase
    .from("services")
    .select("name, price, slot_duration_minutes")
    .eq("business_id", id)
    .eq("is_active", true)
    .order("price", { ascending: true });

  const amenities = parseAmenities(business.amenities);
  const list = (services ?? []).map((s) => ({
    name: s.name,
    price: Number(s.price),
    minutes: s.slot_duration_minutes,
  }));
  const safeMaps = business.maps_url && /^https?:\/\//i.test(business.maps_url) ? business.maps_url : null;
  return businessMarkdown({
    id: business.id,
    name: business.name,
    zone: business.zone,
    category: resolveCategory(business.category, business.name, ...amenities),
    description: business.description ?? null,
    amenities,
    phone: business.phone,
    mapsUrl: safeMaps,
    cancellationPolicy: business.cancellation_policy,
    bookable: list.length > 0,
    services: list,
  });
}

export async function GET(request: NextRequest) {
  const raw = request.headers.get(MARKDOWN_PATH_HEADER) ?? request.nextUrl.searchParams.get("path") ?? "/";
  const pathname = raw.startsWith("/") ? raw.slice(0, 512) : "/";
  const route = classifyMarkdownPath(pathname);

  if (route.kind === "page") {
    return respond(await pageMarkdown(route.page), 200, route.page);
  }
  if (route.kind === "business") {
    const body = await loadBusiness(route.id);
    if (body) return respond(body, 200, `/negocios/${route.id}`);
  }
  return respond(notFoundMarkdown(pathname), 404, null);
}
