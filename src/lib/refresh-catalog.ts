import { revalidateTag, updateTag } from "next/cache";
import { after } from "next/server";
import { CATALOG_TAG } from "@/lib/catalog";
import { absoluteUrl } from "@/lib/site";

/** Después de que un dueño o el admin cambia algo público: se ve en la siguiente carga. */
export function refreshCatalog() {
  updateTag(CATALOG_TAG);
}

/**
 * Después de una reserva: las páginas se rehacen en segundo plano, sin demorar la respuesta. En
 * producción se piden de una vez, para que quien llegue después ya vea esa hora ocupada.
 */
export function markCatalogStale() {
  revalidateTag(CATALOG_TAG, "max");
  if (process.env.VERCEL_ENV !== "production") return;
  after(() => Promise.allSettled(["/api/catalog", "/"].map((path) => fetch(absoluteUrl(path), { cache: "no-store", signal: AbortSignal.timeout(10_000) }))));
}
