"use client";

import { useEffect, useRef, useState } from "react";
import { BusinessShelfCard, Shelf, ShelfHeading } from "@/components/businesses/StoreShelf";
import type { LiveCatalog } from "@/lib/client/catalog-store";
import { openingsFrom } from "@/lib/slots";
import { SUGGESTION_REASON_LABELS, type SuggestionsResponse } from "@/lib/suggestions";
import { momentAt } from "@/lib/when";

/**
 * «Para ti»: hasta tres negocios según las reservas anteriores de la persona. Se pide después de
 * mostrar la portada para no retrasarla; si no hay historial, no ocupa espacio.
 */
export function SuggestedForYou({ catalog, today }: { catalog: LiveCatalog; today: string }) {
  const { businesses, busyIndex, now } = catalog;
  const [result, setResult] = useState<SuggestionsResponse | null>(null);
  const asked = useRef(false);

  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    const openToday = new Set(openingsFrom(businesses, momentAt(now * 1000), busyIndex, now).map((o) => o.business.id));
    const signals = businesses.filter((b) => b.services.length > 0).map((b) => ({ id: b.id, availableToday: openToday.has(b.id), recentBookings: b.recent }));
    fetch("/api/suggestions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ businesses: signals }) })
      .then((response) => (response.ok ? (response.json() as Promise<SuggestionsResponse>) : null))
      .then((data) => {
        if (data && Array.isArray(data.items)) setResult(data);
      })
      .catch(() => {
        // Sin sugerencias la portada funciona igual.
      });
  }, [businesses, busyIndex, now]);

  if (!result?.personalized || result.items.length === 0) return null;
  const reasons = new Map(result.items.map((item) => [item.id, SUGGESTION_REASON_LABELS[item.reason]]));
  const picked = businesses.filter((b) => reasons.has(b.id));
  const order = result.items.map((item) => item.id);
  const rows = openingsFrom(picked, momentAt(now * 1000), busyIndex, now, { maxDays: 14 }).sort((a, b) => order.indexOf(a.business.id) - order.indexOf(b.business.id));
  if (rows.length === 0) return null;

  return (
    <section aria-labelledby="bk-para-ti">
      <ShelfHeading id="bk-para-ti" lead="Para ti." rest={result.source === "ai" ? "Sugerido con IA según tus reservas." : "Según tus reservas anteriores."} />
      <Shelf label="Para ti">
        {rows.map((item) => (
          <BusinessShelfCard key={item.business.id} item={item} today={today} note={reasons.get(item.business.id)} />
        ))}
      </Shelf>
    </section>
  );
}
