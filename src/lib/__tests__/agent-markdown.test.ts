import { describe, expect, it } from "vitest";
import {
  businessMarkdown,
  categoryMarkdown,
  classifyMarkdownPath,
  contactMarkdown,
  homeMarkdown,
  llmsTxt,
  notFoundMarkdown,
  prefersMarkdown,
  variesOnAccept,
} from "@/lib/agent/markdown";
import { homeJsonLd, serializeJsonLd } from "@/lib/agent/jsonld";
import { sitemapEntries } from "@/lib/agent/sitemap";
import { SITE_URL } from "@/lib/site";

describe("prefersMarkdown", () => {
  it("acepta a quien pide text/markdown", () => {
    expect(prefersMarkdown("text/markdown")).toBe(true);
    expect(prefersMarkdown("text/markdown, text/html;q=0.8")).toBe(true);
    expect(prefersMarkdown("text/markdown;q=0.9, text/html;q=0.9")).toBe(true);
    expect(prefersMarkdown("text/x-markdown")).toBe(true);
  });

  it("los navegadores siguen recibiendo HTML", () => {
    expect(prefersMarkdown("text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8")).toBe(false);
    expect(prefersMarkdown("*/*")).toBe(false);
    expect(prefersMarkdown(null)).toBe(false);
    expect(prefersMarkdown("")).toBe(false);
  });

  it("respeta la preferencia por HTML y q=0", () => {
    expect(prefersMarkdown("text/html, text/markdown;q=0.5")).toBe(false);
    expect(prefersMarkdown("text/markdown;q=0")).toBe(false);
    expect(prefersMarkdown("text/*;q=1, text/markdown;q=0.4")).toBe(false);
  });
});

describe("classifyMarkdownPath", () => {
  it("reconoce las páginas públicas y sus alias en inglés", () => {
    expect(classifyMarkdownPath("/")).toEqual({ kind: "page", page: "/" });
    expect(classifyMarkdownPath("/acerca/")).toEqual({ kind: "page", page: "/acerca" });
    expect(classifyMarkdownPath("/about")).toEqual({ kind: "page", page: "/acerca" });
    expect(classifyMarkdownPath("/contact")).toEqual({ kind: "page", page: "/contacto" });
    expect(classifyMarkdownPath("/privacy")).toEqual({ kind: "page", page: "/privacidad" });
  });

  it("los negocios necesitan un id válido", () => {
    const id = "8fe35de6-113d-4742-93bc-33f58f19ae12";
    expect(classifyMarkdownPath(`/negocios/${id}`)).toEqual({ kind: "business", id });
    expect(classifyMarkdownPath("/negocios/no-existe")).toEqual({ kind: "not-found" });
  });

  it("las pantallas con sesión quedan en HTML y lo demás es 404", () => {
    expect(classifyMarkdownPath("/panel/horarios")).toEqual({ kind: "html" });
    expect(classifyMarkdownPath("/login")).toEqual({ kind: "html" });
    expect(classifyMarkdownPath("/api/availability")).toEqual({ kind: "html" });
    expect(classifyMarkdownPath("/__ora-404-probe")).toEqual({ kind: "not-found" });
    expect(classifyMarkdownPath("/paneles")).toEqual({ kind: "not-found" });
  });

  it("solo varían según Accept las páginas con versión en Markdown", () => {
    expect(variesOnAccept("/")).toBe(true);
    expect(variesOnAccept("/negocios/8fe35de6-113d-4742-93bc-33f58f19ae12")).toBe(true);
    expect(variesOnAccept("/panel")).toBe(false);
  });
});

describe("contenido en Markdown", () => {
  it("el inicio lista negocios sin inventar precios de fichas informativas", () => {
    const md = homeMarkdown([
      { id: "a", name: "Cancha Uno", zone: "San Francisco", category: "deportes", minPrice: 40, bookable: true },
      { id: "b", name: "Barbería [Dos]", zone: null, category: "belleza", minPrice: null, bookable: false },
    ]);
    expect(md.startsWith("# Bookealo: reservas en línea en Panamá\n")).toBe(true);
    expect(md).toContain(`[Cancha Uno](${SITE_URL}/negocios/a)`);
    expect(md).toContain("desde USD 40");
    expect(md).toContain("Barbería \\[Dos\\]");
    expect(md).toContain("ficha informativa, sin reserva en línea)");
    expect(md).toContain(`${SITE_URL}/llms.txt`);
  });

  it("la ficha informativa no muestra servicios ni precios", () => {
    const md = businessMarkdown({
      id: "x",
      name: "Cancha Sintética SF73",
      zone: "San Francisco",
      category: "deportes",
      description: "Fútbol 5 y 7.",
      amenities: ["Fútbol 5"],
      phone: "+507 6316-5596",
      mapsUrl: "https://maps.google.com/?q=SF73",
      cancellationPolicy: null,
      bookable: false,
      services: [],
    });
    expect(md).toContain("# Cancha Sintética SF73");
    expect(md).toContain("ficha informativa");
    expect(md).not.toContain("## Servicios");
    expect(md).toContain("Teléfono: +507 6316-5596");
  });

  it("un negocio que reserva muestra sus servicios", () => {
    const md = businessMarkdown({
      id: "y",
      name: "Barbería",
      zone: null,
      category: "belleza",
      description: null,
      amenities: [],
      phone: null,
      mapsUrl: null,
      cancellationPolicy: "Cancela con 2 horas.",
      bookable: true,
      services: [{ name: "Corte", price: 12.5, minutes: 30 }],
    });
    expect(md).toContain("- Corte: USD 12.50, 30 min");
    expect(md).toContain("## Política de cancelación");
  });

  it("el 404 explica el error y enlaza a llms.txt y al sitemap", () => {
    const md = notFoundMarkdown("/no-existe");
    expect(md.length).toBeGreaterThan(20);
    expect(md).toContain("# Página no encontrada");
    expect(md).toContain(`${SITE_URL}/llms.txt`);
    expect(md).toContain(`${SITE_URL}/sitemap.xml`);
  });

  it("contacto muestra el correo del equipo", () => {
    expect(contactMarkdown({ email: "equipo@example.com", phone: null })).toContain(
      "[equipo@example.com](mailto:equipo@example.com)",
    );
  });

  it("llms.txt sigue el formato y dice cuándo usar Bookealo", () => {
    const txt = llmsTxt();
    const lines = txt.split("\n");
    expect(lines[0]).toBe("# Bookealo");
    expect(lines[2].startsWith("> ")).toBe(true);
    expect(txt).toContain("## Cuándo usar Bookealo");
    expect(txt).toContain("## Cuándo no");
    expect(txt).toContain("## Optional");
    expect(txt).toMatch(/\]\(https?:\/\/[^)]+\/acerca\)/);
  });
});

describe("sitemap", () => {
  it("incluye las páginas fijas y cada negocio una sola vez, con fecha", () => {
    const entries = sitemapEntries([
      { id: "a", createdAt: "2026-12-01T10:00:00Z" },
      { id: "a", createdAt: "2026-12-01T10:00:00Z" },
      { id: "b", createdAt: null },
    ]);
    const urls = entries.map((e) => e.url);
    expect(urls).toContain(`${SITE_URL}/`);
    expect(urls).toContain(`${SITE_URL}/contacto`);
    expect(urls.filter((u) => u.endsWith("/negocios/a"))).toHaveLength(1);
    expect(entries.find((e) => e.url.endsWith("/negocios/a"))?.lastModified).toEqual(new Date("2026-12-01T10:00:00Z"));
    expect(entries.every((e) => e.url.startsWith(SITE_URL))).toBe(true);
  });
});

describe("JSON-LD", () => {
  it("la organización trae contacto y dirección", () => {
    const data = homeJsonLd({ email: "equipo@example.com", phone: null });
    const org = data["@graph"].find((node) => node["@type"] === "Organization") as Record<string, unknown>;
    expect(org.name).toBe("Bookealo");
    expect(org.url).toBe(SITE_URL);
    expect(org.address).toMatchObject({ "@type": "PostalAddress", addressCountry: "PA" });
    expect(org.contactPoint).toEqual([
      expect.objectContaining({ "@type": "ContactPoint", email: "equipo@example.com", contactType: "customer support" }),
    ]);
    expect(Array.isArray(org.knowsAbout)).toBe(true);
  });

  it("sin contacto configurado no inventa uno", () => {
    const data = homeJsonLd({ email: null, phone: null });
    const org = data["@graph"][0] as Record<string, unknown>;
    expect(org.contactPoint).toBeUndefined();
  });

  it("no deja cerrar la etiqueta script", () => {
    expect(serializeJsonLd({ a: "</script><b>" })).not.toContain("</script>");
  });
});

describe("categorías para agentes", () => {
  it("reconoce la página de una categoría y rechaza las que no existen", () => {
    expect(classifyMarkdownPath("/categoria/limpieza")).toEqual({ kind: "category", category: "limpieza" });
    expect(classifyMarkdownPath("/categoria/casinos")).toEqual({ kind: "not-found" });
    expect(classifyMarkdownPath("/buscar")).toEqual({ kind: "html" });
    expect(classifyMarkdownPath("/reserva/30a1299b-c5a2-4649-ae45-17a810fb9ef9")).toEqual({ kind: "html" });
  });

  it("dice cuáles negocios son ficticios", () => {
    const md = categoryMarkdown("limpieza", [
      { id: "a", name: "Brillo", zone: "Obarrio", category: "limpieza", minPrice: 45, bookable: true, demo: true },
      { id: "b", name: "Otro", zone: null, category: "hogar", minPrice: 20, bookable: true },
    ]);
    expect(md).toContain("negocio ficticio de demostración, desde USD 45");
    expect(md).not.toContain("Otro");
  });
});
