import type { CatalogBusiness } from "@/lib/catalog-types";
import { CATEGORIES, CATEGORY_ORDER } from "@/lib/categories";
import { FAQ } from "@/lib/faq";
import { FEATURED_DAYS, FEATURED_PRICE_USD } from "@/lib/featured";
import { PRO_DAYS, PRO_PRICE_USD } from "@/lib/plans";
import {
  SITE_ADDRESS,
  SITE_DESCRIPTION,
  SITE_KEYWORDS,
  SITE_NAME,
  SITE_TAGLINE,
  SITE_URL,
  absoluteUrl,
  siteContact,
} from "@/lib/site";

/**
 * Datos estructurados (schema.org en JSON-LD) del inicio: quién es Bookealo, cómo contactarlo y
 * qué servicio ofrece. Solo datos públicos y reales; el contacto sale de `siteContact()`.
 */
export function homeJsonLd(contact = siteContact()) {
  const orgId = `${SITE_URL}/#organization`;
  const contactPoint =
    contact.email || contact.phone
      ? [
          {
            "@type": "ContactPoint",
            contactType: "customer support",
            ...(contact.email ? { email: contact.email } : {}),
            ...(contact.phone ? { telephone: contact.phone } : {}),
            areaServed: "PA",
            availableLanguage: ["es"],
            url: absoluteUrl("/contacto"),
          },
        ]
      : undefined;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": orgId,
        name: SITE_NAME,
        url: SITE_URL,
        logo: absoluteUrl("/icons/icon-512.png"),
        description: SITE_DESCRIPTION,
        slogan: SITE_TAGLINE,
        address: { "@type": "PostalAddress", ...SITE_ADDRESS },
        areaServed: { "@type": "Country", name: "Panamá" },
        ...(contactPoint ? { contactPoint } : {}),
        ...(contact.email ? { email: contact.email } : {}),
        knowsAbout: SITE_KEYWORDS,
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: SITE_URL,
        name: SITE_NAME,
        description: SITE_DESCRIPTION,
        inLanguage: "es-PA",
        publisher: { "@id": orgId },
        potentialAction: {
          "@type": "SearchAction",
          target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/buscar?q={search_term_string}` },
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "FAQPage",
        "@id": `${SITE_URL}/#preguntas`,
        mainEntity: FAQ.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
      },
      {
        "@type": "Service",
        "@id": `${SITE_URL}/#service`,
        name: `${SITE_NAME}: reservas en línea en Panamá`,
        serviceType: "Reservas en línea de servicios por horario",
        description: SITE_DESCRIPTION,
        provider: { "@id": orgId },
        areaServed: { "@type": "Country", name: "Panamá" },
        url: SITE_URL,
        hasOfferCatalog: {
          "@type": "OfferCatalog",
          name: "Categorías",
          itemListElement: CATEGORY_ORDER.map((key) => ({
            "@type": "OfferCatalog",
            name: CATEGORIES[key].label,
            description: CATEGORIES[key].blurb,
            url: absoluteUrl(`/categoria/${key}`),
          })),
        },
        offers: [
          {
            "@type": "Offer",
            name: "Publicar un negocio",
            price: "0",
            priceCurrency: "USD",
            url: absoluteUrl("/publicar"),
          },
          {
            "@type": "Offer",
            name: "Plan Pro",
            price: String(PRO_PRICE_USD),
            priceCurrency: "USD",
            description: `Métricas completas por ${PRO_DAYS} días`,
          },
          {
            "@type": "Offer",
            name: "Destacado",
            price: String(FEATURED_PRICE_USD),
            priceCurrency: "USD",
            description: `Aparece primero dentro de las búsquedas que ya coinciden, por ${FEATURED_DAYS} días`,
          },
        ],
      },
    ],
  };
}

/** Negocio real que recibe reservas. Las fichas informativas y los de demostración no llevan datos estructurados. */
export function businessJsonLd(b: CatalogBusiness) {
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": absoluteUrl(`/negocios/${b.id}`),
    name: b.name,
    url: absoluteUrl(`/negocios/${b.id}`),
    ...(b.description ? { description: b.description } : {}),
    ...(b.phone ? { telephone: b.phone } : {}),
    ...(b.maps ? { hasMap: b.maps } : {}),
    address: { "@type": "PostalAddress", ...SITE_ADDRESS, ...(b.zone ? { streetAddress: b.zone } : {}) },
    makesOffer: b.services.map((s) => ({
      "@type": "Offer",
      price: String(s.price),
      priceCurrency: "USD",
      itemOffered: { "@type": "Service", name: s.name },
    })),
    potentialAction: { "@type": "ReserveAction", target: absoluteUrl(`/negocios/${b.id}`) },
  };
}

/** JSON listo para un <script type="application/ld+json">: sin "<" que pueda cerrar la etiqueta. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
