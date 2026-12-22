import type { CatalogBusiness } from "@/lib/catalog-types";

/** Mientras haya negocios ficticios en la lista, se dice ahí mismo. */
export function DemoNote({ businesses, className = "" }: { businesses: Pick<CatalogBusiness, "demo">[]; className?: string }) {
  if (!businesses.some((b) => b.demo)) return null;
  const all = businesses.every((b) => b.demo);
  return <p className={`max-w-[62ch] text-[16px] text-sub ${className}`}>{all ? "Estos negocios son de demostración: puedes probar la reserva completa y nadie va a llegar." : "Algunos son de demostración; lo dicen en su página."}</p>;
}
