import type { ReactNode } from "react";
import { BusinessShelfCard, type ShelfItem } from "@/components/businesses/StoreShelf";

/** Contenedor centrado al ancho de lectura de la portada. */
export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1024px] px-6 min-[900px]:px-[22px] ${className}`}>{children}</div>;
}

/** Resultados: filas en el teléfono, tarjetas desde 560 px. Sin `ready` se ven sin horas, que aún se confirman. */
export function ResultGrid({ items, today, ready, dim = false }: { items: ShelfItem[]; today: string; ready: boolean; dim?: boolean }) {
  return (
    <div className={`grid gap-3 transition-opacity duration-300 min-[560px]:grid-cols-2 min-[560px]:gap-5 min-[900px]:grid-cols-3 ${dim ? "opacity-60" : ""}`}>
      {items.map((item) => (
        <BusinessShelfCard key={item.business.id} item={ready ? item : { ...item, slots: null }} today={today} fluid />
      ))}
    </div>
  );
}

/** «Ver todo»: quita la búsqueda y los filtros. */
export function ClearButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex min-h-11 cursor-pointer items-center text-[15px] text-[#2997ff] hover:underline min-[900px]:text-[17px]">
      Ver todo
    </button>
  );
}
