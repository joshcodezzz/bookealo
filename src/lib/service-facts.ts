import type { CatalogBusiness, CatalogService } from "@/lib/catalog-types";
import { formatDuration, saysDuration } from "@/lib/when";

/** Lo que hay que saber del servicio en una línea: cuánto dura y, solo en canchas, si es techada. */
export function serviceFacts(business: Pick<CatalogBusiness, "category">, service: Pick<CatalogService, "name" | "minutes" | "roofed">): string {
  const roof = business.category === "deportes" ? (service.roofed ? "techada" : "al aire libre") : null;
  return [saysDuration(service.name) ? null : formatDuration(service.minutes), roof].filter(Boolean).join(", ");
}
