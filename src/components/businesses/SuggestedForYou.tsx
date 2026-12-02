"use client";

import { useEffect, useState } from "react";
import {
  BusinessShelfCard,
  Shelf,
  ShelfHeading,
  type ShelfBusiness,
} from "@/components/businesses/StoreShelf";
import { SUGGESTION_REASON_LABELS, type SuggestionsResponse } from "@/lib/suggestions";

export type SuggestableBusiness = ShelfBusiness;

/**
 * «Para ti»: hasta tres negocios sugeridos según las reservas anteriores de la persona.
 * Se carga después de la portada para no retrasarla; si no hay nada que sugerir, no ocupa espacio.
 */
export function SuggestedForYou({ businesses }: { businesses: SuggestableBusiness[] }) {
  const [result, setResult] = useState<SuggestionsResponse | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/suggestions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        businesses: businesses.map((b) => ({
          id: b.id,
          availableToday: b.todayFirstSlot !== null,
          recentBookings: b.recentBookings,
        })),
      }),
      signal: controller.signal,
    })
      .then((response) => (response.ok ? (response.json() as Promise<SuggestionsResponse>) : null))
      .then((data) => {
        if (data && Array.isArray(data.items)) setResult(data);
      })
      .catch(() => {
        // Sin sugerencias la portada funciona igual.
      });
    return () => controller.abort();
    // La lista llega del servidor una vez por carga de página.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!result) return null;
  const byId = new Map(businesses.map((b) => [b.id, b]));
  const items = result.items.flatMap((item) => {
    const business = byId.get(item.id);
    return business ? [{ business, reason: item.reason }] : [];
  });
  if (items.length === 0) return null;

  const lead = result.personalized ? "Para ti." : "Para empezar.";
  const rest = result.personalized
    ? result.source === "ai"
      ? "Sugerido con IA según tus reservas anteriores."
      : "Según tus reservas anteriores."
    : "Negocios con turnos y movimiento hoy.";

  return (
    <section aria-labelledby="bk-para-ti" className="pb-14 min-[900px]:pb-20">
      <ShelfHeading id="bk-para-ti" lead={lead} rest={rest} />
      <Shelf label={result.personalized ? "Para ti" : "Para empezar"}>
        {items.map(({ business, reason }) => (
          <BusinessShelfCard key={business.id} business={business} eyebrow={SUGGESTION_REASON_LABELS[reason]} />
        ))}
      </Shelf>
    </section>
  );
}
