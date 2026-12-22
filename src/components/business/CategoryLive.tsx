"use client";

import { useMemo, useState } from "react";
import { DayStrip } from "@/components/business/Agenda";
import { DemoNote } from "@/components/catalog/DemoNote";
import { OpeningRow } from "@/components/catalog/OpeningRow";
import type { Catalog } from "@/lib/catalog-types";
import type { BusinessCategory } from "@/lib/categories";
import { useLiveCatalog } from "@/lib/client/catalog-store";
import { promoteFeatured } from "@/lib/featured";
import { compareSlots, nextSlots, slotsOn } from "@/lib/slots";
import { momentAt, nextDays } from "@/lib/when";

/** Todos los de una categoría con sus horas del día elegido; sin elegir día, las próximas de cada uno. */
export function CategoryLive({ catalog: initial, category }: { catalog: Catalog; category: BusinessCategory }) {
  const { at, businesses, busyIndex, now, ready } = useLiveCatalog(initial);
  const from = useMemo(() => momentAt(now * 1000), [now]);
  const [date, setDate] = useState<string | null>(null);
  const [zone, setZone] = useState("");
  const all = useMemo(() => businesses.filter((b) => b.category === category && b.services.length > 0), [businesses, category]);
  const zones = [...new Set(all.flatMap((b) => (b.zone ? [b.zone] : [])))].sort((a, b) => a.localeCompare(b, "es"));
  const list = zone ? all.filter((b) => b.zone === zone) : all;
  const days = useMemo(() => (now ? nextDays(from.date) : []), [now, from.date]);

  const rows = useMemo(() => {
    // Antes de saber la hora se ordena con la de la foto del catálogo, para que las filas no salten.
    const [start, seconds] = ready ? [from, now] : [momentAt(at), at / 1000];
    const flat = list.flatMap((business) =>
      business.services.map((service) => {
        const slots = date ? slotsOn(service, date, busyIndex, seconds).slice(0, 3) : nextSlots(service, start, busyIndex, seconds, 3);
        return { id: business.id, business, service, slots, featured: business.featured, listedOnly: false };
      }),
    );
    const sorted = [...flat].sort((a, b) => (a.slots[0] && b.slots[0] ? compareSlots(a.slots[0], b.slots[0]) : b.slots.length - a.slots.length));
    // Solo el primer servicio de cada negocio compite por el lugar destacado.
    const seen = new Set<string>();
    const [firsts, rest] = [sorted.filter((r) => !seen.has(r.id) && seen.add(r.id)), new Set(sorted)];
    const promoted = promoteFeatured(firsts, `${start.date}:${category}`);
    const top = promoted.filter((r) => "promoted" in r && r.promoted);
    return [...top, ...sorted.filter((r) => rest.has(r) && !top.some((t) => t.service.id === r.service.id))];
  }, [list, ready, date, busyIndex, now, from, at, category]);

  const firstOf = new Set<string>();
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="min-w-0 max-w-full">
          <DayStrip days={days} value={date ?? ""} open={(d) => list.some((b) => b.services.some((s) => slotsOn(s, d, busyIndex, now).length > 0))} onChange={(d) => setDate(d === date ? null : d)} />
        </div>
        {zones.length > 1 ? (
          <label className="flex items-center gap-3 text-[16px]">
            Zona
            <select value={zone} onChange={(event) => setZone(event.target.value)} className="h-12 rounded-[12px] border border-line bg-panel px-3.5 text-[16px]">
              <option value="">Todas</option>
              {zones.map((z) => (
                <option key={z}>{z}</option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      <ul className="mt-6 divide-y divide-line border-y border-line">
        {rows.map((row) => {
          const morph = !firstOf.has(row.id);
          firstOf.add(row.id);
          return <OpeningRow key={row.service.id} business={row.business} service={row.service} slots={ready ? row.slots : null} promoted={Boolean("promoted" in row && row.promoted)} today={from.date} date={date ?? from.date} morph={morph} />;
        })}
      </ul>
      <DemoNote businesses={all} className="mt-4" />
      {all.length === 0 ? <p className="py-8 text-[18px] text-sub">Todavía no hay nadie publicado en esta categoría.</p> : null}
    </div>
  );
}
