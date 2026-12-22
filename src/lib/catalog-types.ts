import type { BusinessCategory } from "@/lib/categories";

/** Apertura y cierre en minutos desde medianoche, o null si ese día no atiende. */
export type DayHours = [open: number, close: number] | null;

export type CatalogService = {
  id: string;
  name: string;
  price: number;
  minutes: number;
  roofed: boolean;
  /** Siete posiciones: 0 = domingo … 6 = sábado */
  week: DayHours[];
};

export type CatalogBusiness = {
  id: string;
  name: string;
  zone: string | null;
  category: BusinessCategory;
  cover: string | null;
  amenities: string[];
  description: string | null;
  phone: string | null;
  maps: string | null;
  policy: string | null;
  /** Lo administra un dueño con cuenta (se le puede escribir) */
  owned: boolean;
  /** Pagó Destacado y está vigente */
  featured: boolean;
  /** Ficha informativa: sin servicios ni dueño, todavía no recibe reservas aquí */
  listedOnly: boolean;
  /** Negocio ficticio de demostración */
  demo: boolean;
  /** Reservas reales de los últimos 30 días */
  recent: number;
  createdAt: string | null;
  services: CatalogService[];
};

/** [servicio, inicio, fin] en segundos desde 1970 */
export type BusyRange = [serviceId: string, start: number, end: number];

export type Catalog = {
  /** Momento en que se leyó la base (ms) */
  at: number;
  businesses: CatalogBusiness[];
  busy: BusyRange[];
  error: string | null;
  /** Solo trae una parte (la página de un negocio o de una categoría): no reemplaza al completo */
  partial?: boolean;
};

/** Lo justo para una página: menos peso y precargas más rápidas. */
export function sliceCatalog(catalog: Catalog, keep: (business: CatalogBusiness) => boolean): Catalog {
  const businesses = catalog.businesses.filter(keep);
  const services = new Set(businesses.flatMap((b) => b.services.map((s) => s.id)));
  return { ...catalog, businesses, busy: catalog.busy.filter(([id]) => services.has(id)), partial: true };
}

export const EMPTY_CATALOG: Catalog = { at: 0, businesses: [], busy: [], error: null };

export function minPrice(business: Pick<CatalogBusiness, "services">): number | null {
  return business.services.length ? Math.min(...business.services.map((s) => s.price)) : null;
}
