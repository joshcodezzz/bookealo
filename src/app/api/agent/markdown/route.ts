import type { NextRequest } from "next/server";
import {
  MARKDOWN_CONTENT_TYPE,
  MARKDOWN_PATH_HEADER,
  aboutMarkdown,
  businessMarkdown,
  categoryMarkdown,
  classifyMarkdownPath,
  contactMarkdown,
  homeMarkdown,
  legalMarkdown,
  notFoundMarkdown,
  publishMarkdown,
  type HomeListing,
  type MarkdownPage,
} from "@/lib/agent/markdown";
import { getCatalog } from "@/lib/catalog";
import { minPrice } from "@/lib/catalog-types";
import { absoluteUrl, siteContact } from "@/lib/site";

/**
 * Versión en Markdown de las páginas públicas. El proxy reescribe aquí las peticiones con
 * `Accept: text/markdown` (la dirección que ve el agente no cambia). Usa el mismo catálogo público que
 * las páginas.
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

async function listings(): Promise<HomeListing[]> {
  const { businesses } = await getCatalog();
  return businesses.map((b) => ({ id: b.id, name: b.name, zone: b.zone, category: b.category, minPrice: minPrice(b), bookable: b.services.length > 0, demo: b.demo }));
}

async function pageMarkdown(page: MarkdownPage): Promise<string> {
  switch (page) {
    case "/":
      return homeMarkdown(await listings());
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

async function loadBusiness(id: string): Promise<string | null> {
  const { businesses } = await getCatalog();
  const b = businesses.find((item) => item.id === id);
  if (!b) return null;
  return businessMarkdown({
    id: b.id,
    name: b.name,
    zone: b.zone,
    category: b.category,
    description: b.description,
    amenities: b.amenities,
    phone: b.phone,
    mapsUrl: b.maps,
    cancellationPolicy: b.policy,
    bookable: b.services.length > 0,
    demo: b.demo,
    services: b.services.map((s) => ({ name: s.name, price: s.price, minutes: s.minutes })),
  });
}

export async function GET(request: NextRequest) {
  const raw = request.headers.get(MARKDOWN_PATH_HEADER) ?? request.nextUrl.searchParams.get("path") ?? "/";
  const pathname = raw.startsWith("/") ? raw.slice(0, 512) : "/";
  const route = classifyMarkdownPath(pathname);

  if (route.kind === "page") {
    return respond(await pageMarkdown(route.page), 200, route.page);
  }
  if (route.kind === "category") {
    return respond(categoryMarkdown(route.category, await listings()), 200, `/categoria/${route.category}`);
  }
  if (route.kind === "business") {
    const body = await loadBusiness(route.id);
    if (body) return respond(body, 200, `/negocios/${route.id}`);
  }
  return respond(notFoundMarkdown(pathname), 404, null);
}
