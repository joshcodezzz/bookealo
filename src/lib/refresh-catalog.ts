import { revalidateTag, updateTag } from "next/cache";
import { CATALOG_TAG } from "@/lib/catalog";

/** Después de que un dueño o el admin cambia algo público: se ve en la siguiente carga. */
export function refreshCatalog() {
  updateTag(CATALOG_TAG);
}

/** Después de una reserva: las páginas se rehacen en segundo plano, sin demorar la respuesta. */
export function markCatalogStale() {
  revalidateTag(CATALOG_TAG, "max");
}
