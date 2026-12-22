import { getCatalogForPage } from "@/lib/catalog";

/** El catálogo público en JSON: lo piden las páginas ya abiertas para refrescar las horas libres. */
export const revalidate = 30;

export async function GET() {
  return Response.json(await getCatalogForPage());
}
