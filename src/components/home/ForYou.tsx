"use client";

import { useEffect, useRef, useState } from "react";
import { OpeningRow } from "@/components/catalog/OpeningRow";
import type { LiveCatalog } from "@/lib/client/catalog-store";
import { nextSlots } from "@/lib/slots";
import { SUGGESTION_REASON_LABELS, type SuggestionsResponse } from "@/lib/suggestions";
import { momentAt } from "@/lib/when";

/** Sugerencias para quien ya ha reservado con su cuenta. Sin historial no aparece nada. */
export function ForYou({ catalog, today }: { catalog: LiveCatalog; today: string }) {
  const { businesses, busyIndex, now, ready } = catalog;
  const [data, setData] = useState<SuggestionsResponse | null>(null);
  const asked = useRef(false);

  useEffect(() => {
    if (!ready || asked.current) return;
    asked.current = true;
    const from = momentAt(now * 1000);
    const signals = businesses
      .filter((b) => b.services.length)
      .map((b) => ({ id: b.id, availableToday: b.services.some((s) => nextSlots(s, from, busyIndex, now, 1, 1).length > 0), recentBookings: b.recent }));
    fetch("/api/suggestions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ businesses: signals }) })
      .then((response) => (response.ok ? (response.json() as Promise<SuggestionsResponse>) : null))
      .then((body) => body && setData(body))
      .catch(() => undefined);
  }, [ready, businesses, busyIndex, now]);

  if (!data?.personalized || !data.items.length || !now) return null;
  const from = momentAt(now * 1000);
  const rows = data.items.flatMap((item) => {
    const business = businesses.find((b) => b.id === item.id);
    const service = business?.services[0];
    return business && service ? [{ business, service, reason: SUGGESTION_REASON_LABELS[item.reason] }] : [];
  });
  if (!rows.length) return null;

  return (
    <section aria-labelledby="para-ti" className="wrap pt-14 min-[900px]:pt-20">
      <h2 id="para-ti" className="display text-[clamp(28px,4vw,52px)]">
        Para ti
      </h2>
      <ul className="mt-6 divide-y divide-line border-y border-line">
        {rows.map(({ business, service, reason }) => (
          <OpeningRow key={business.id} business={{ ...business, zone: reason }} service={service} slots={nextSlots(service, from, busyIndex, now, 3)} today={today} date={today} />
        ))}
      </ul>
    </section>
  );
}
