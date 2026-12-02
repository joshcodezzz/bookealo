"use client";

import { useMemo, useState, useTransition } from "react";
import { saveCustomerNoteAction } from "@/actions/crm";
import { Sheet } from "@/components/ui/Sheet";
import {
  ChatIcon,
  PhoneIcon,
  SearchIcon,
  UsersIcon,
} from "@/components/ui/Icons";
import { EmptyState } from "@/components/ui/States";
import { formatUSD } from "@/lib/currency";
import {
  type CrmCustomer,
  type CrmSegment,
  INACTIVE_DAYS,
  whatsappUrl,
} from "@/lib/crm";
import { formatPanamaDate, formatPanamaTime } from "@/lib/dates";
import type { BookingSource } from "@/types/database";

type Filter = "todos" | CrmSegment;

const FILTERS: { id: Filter; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "frecuente", label: "Frecuentes" },
  { id: "nuevo", label: "Nuevos" },
  { id: "inactivo", label: "Sin volver" },
];

const SEGMENT_LABEL: Record<CrmSegment, string> = {
  frecuente: "Frecuente",
  nuevo: "Nuevo",
  inactivo: "Sin volver",
};

const SEGMENT_STYLE: Record<CrmSegment, string> = {
  frecuente: "border-[#34c470]/30 text-[#34c470]",
  nuevo: "border-[#2997ff]/40 text-[#2997ff]",
  inactivo: "border-[#ff9f0a]/40 text-[#ff9f0a]",
};

const SOURCE_LABEL: Record<BookingSource, string> = {
  bookealo: "Llegó por Bookealo",
  propio: "Llegó por tu enlace",
  manual: "La agregaste tú",
};

const STATUS_LABEL = {
  confirmed: "Confirmada",
  pending: "Por confirmar",
  cancelled: "Cancelada",
  blocked: "Bloqueo",
} as const;

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

export function CustomersCRM({ customers }: { customers: CrmCustomer[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("todos");
  const [openKey, setOpenKey] = useState<string | null>(null);
  // Notas guardadas en esta visita, para no esperar a que el servidor recargue la lista
  const [savedNotes, setSavedNotes] = useState<Record<string, string>>({});

  const counts = useMemo(() => {
    const c = { todos: customers.length, frecuente: 0, nuevo: 0, inactivo: 0 };
    for (const customer of customers)
      for (const s of customer.segments) c[s] += 1;
    return c;
  }, [customers]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, "");
    return customers.filter((c) => {
      if (filter !== "todos" && !c.segments.includes(filter)) return false;
      if (!q) return true;
      if (c.name.toLowerCase().includes(q)) return true;
      return (
        qDigits.length >= 3 &&
        (c.phone ?? "").replace(/\D/g, "").includes(qDigits)
      );
    });
  }, [customers, query, filter]);

  const open = customers.find((c) => c.key === openKey) ?? null;
  const totalVisits = customers.reduce((sum, c) => sum + c.visits, 0);

  if (customers.length === 0) {
    return (
      <EmptyState
        icon={<UsersIcon className="h-5 w-5" />}
        title="Todavía no tienes clientes"
        description="Cada persona que reserve contigo, o que agregues tú con una reserva manual, aparecerá aquí con su historial."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Resumen */}
      <dl className="bk-rise grid grid-cols-2 gap-3 min-[900px]:grid-cols-4">
        <Stat label="Clientes" value={String(counts.todos)} />
        <Stat label="Visitas completadas" value={String(totalVisits)} />
        <Stat
          label="Frecuentes"
          value={String(counts.frecuente)}
          hint={`3 visitas o más`}
        />
        <Stat
          label="Sin volver"
          value={String(counts.inactivo)}
          hint={`Más de ${INACTIVE_DAYS} días`}
        />
      </dl>

      {/* Buscar y filtrar */}
      <div className="flex flex-col gap-3 min-[900px]:flex-row min-[900px]:items-center">
        <label className="relative block min-[900px]:w-[320px]">
          <span className="sr-only">Buscar cliente por nombre o teléfono</span>
          <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#86868b]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nombre o teléfono"
            className="h-11 w-full rounded-full border border-white/[0.09] bg-[#1a1a1c] pl-10 pr-4 text-[15px] text-[#f5f5f7] placeholder-[#86868b] outline-none transition duration-300 focus:border-white/25 focus:bg-[#222225]"
          />
        </label>
        <div
          role="group"
          aria-label="Filtrar clientes"
          className="no-scrollbar -mx-6 flex gap-2 overflow-x-auto px-6 min-[900px]:mx-0 min-[900px]:px-0"
        >
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(f.id)}
                className={`bk-tx inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-[14px] font-medium ${
                  active
                    ? "border-transparent bg-[#f5f5f7] text-black"
                    : "border-white/[0.09] bg-[#1a1a1c] text-[#86868b] hover:bg-[#222225] hover:text-[#f5f5f7]"
                }`}
              >
                {f.label}
                <span className="tabular-nums opacity-60">{counts[f.id]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Lista */}
      {visible.length === 0 ? (
        <p className="rounded-[18px] border border-white/[0.09] bg-[#111113] px-5 py-10 text-center text-[15px] text-[#86868b]">
          Ningún cliente coincide con esa búsqueda.
        </p>
      ) : (
        <ul
          className="overflow-hidden rounded-[20px] border border-white/[0.09] bg-[#111113]"
          aria-label="Clientes"
        >
          {visible.map((c, index) => {
            const note = savedNotes[c.key] ?? c.note;
            return (
              <li
                key={c.key}
                className={index > 0 ? "border-t border-white/[0.08]" : ""}
              >
                <button
                  type="button"
                  onClick={() => setOpenKey(c.key)}
                  className="flex w-full cursor-pointer items-center gap-4 px-4 py-3.5 text-left transition-colors duration-300 hover:bg-[#1a1a1c] min-[900px]:px-5"
                >
                  <span
                    aria-hidden="true"
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10 text-[14px] font-semibold text-[#f5f5f7]"
                  >
                    {initials(c.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="truncate text-[16px] font-semibold text-[#f5f5f7]">
                        {c.name}
                      </span>
                      {c.segments.map((s) => (
                        <span
                          key={s}
                          className={`rounded-full border px-2 py-px text-[11px] font-semibold ${SEGMENT_STYLE[s]}`}
                        >
                          {SEGMENT_LABEL[s]}
                        </span>
                      ))}
                    </span>
                    <span className="mt-0.5 block truncate text-[13px] text-[#86868b]">
                      {c.phone ?? "Sin teléfono"}
                      {note ? ` · ${note}` : ""}
                    </span>
                  </span>
                  <span className="hidden shrink-0 text-right min-[560px]:block">
                    <span className="block text-[15px] font-semibold text-[#f5f5f7] tabular-nums">
                      {plural(c.visits, "visita", "visitas")}
                    </span>
                    <span className="block text-[13px] text-[#86868b] tabular-nums">
                      {c.nextBooking
                        ? `Próxima: ${formatPanamaDate(c.nextBooking.start_time)}`
                        : c.lastVisit
                          ? `Última: ${formatPanamaDate(c.lastVisit)}`
                          : "Sin visitas aún"}
                    </span>
                  </span>
                  <span className="hidden w-[92px] shrink-0 text-right text-[15px] text-[#f5f5f7] tabular-nums min-[900px]:block">
                    {formatUSD(c.totalSpent)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {open && (
        <CustomerSheet
          key={open.key}
          customer={open}
          note={savedNotes[open.key] ?? open.note}
          onClose={() => setOpenKey(null)}
          onSaved={(text) =>
            setSavedNotes((prev) => ({ ...prev, [open.key]: text }))
          }
        />
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-[20px] border border-white/[0.09] bg-[#111113] p-4 min-[900px]:p-5">
      <dt className="text-[13px] text-[#86868b]">{label}</dt>
      <dd className="mt-1 text-[28px] font-semibold leading-none tracking-[-0.02em] text-[#f5f5f7] tabular-nums">
        {value}
      </dd>
      {hint && <dd className="mt-1.5 text-[12px] text-[#86868b]">{hint}</dd>}
    </div>
  );
}

function CustomerSheet({
  customer,
  note,
  onClose,
  onSaved,
}: {
  customer: CrmCustomer;
  note: string;
  onClose: () => void;
  onSaved: (text: string) => void;
}) {
  const [draft, setDraft] = useState(note);
  const [status, setStatus] = useState<{
    kind: "idle" | "saved" | "error";
    message?: string;
  }>({ kind: "idle" });
  const [pending, startTransition] = useTransition();
  const wa = whatsappUrl(customer.phone);
  const dirty = draft.trim() !== note.trim();

  const save = () =>
    startTransition(async () => {
      const result = await saveCustomerNoteAction(customer.key, draft);
      if (result.ok) {
        onSaved(draft.trim());
        setStatus({ kind: "saved" });
      } else {
        setStatus({ kind: "error", message: result.error });
      }
    });

  const actionClass =
    "bk-tx inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full border border-white/10 bg-[#1a1a1c] px-4 text-[14px] font-medium text-[#f5f5f7] hover:bg-[#222225]";

  return (
    <Sheet
      open
      onClose={onClose}
      title={customer.name}
      subtitle={[
        customer.phone,
        customer.hasAccount ? "Tiene cuenta en Bookealo" : "Sin cuenta",
      ]
        .filter(Boolean)
        .join(" · ")}
    >
      <div className="space-y-7 pt-5">
        {(customer.phone || wa) && (
          <div className="flex gap-2">
            {customer.phone && (
              <a href={`tel:${customer.phone}`} className={actionClass}>
                <PhoneIcon className="h-4 w-4" />
                Llamar
              </a>
            )}
            {wa && (
              <a
                href={wa}
                target="_blank"
                rel="noopener noreferrer"
                className={actionClass}
              >
                <ChatIcon className="h-4 w-4" />
                WhatsApp
              </a>
            )}
          </div>
        )}

        <dl className="grid grid-cols-3 gap-2">
          <MiniStat label="Visitas" value={String(customer.visits)} />
          <MiniStat label="Gastado" value={formatUSD(customer.totalSpent)} />
          <MiniStat label="Cancelaciones" value={String(customer.cancelled)} />
        </dl>

        <dl className="space-y-2.5 text-[15px]">
          <Row label="Origen" value={SOURCE_LABEL[customer.firstSource]} />
          <Row
            label="Cliente desde"
            value={
              customer.firstVisit
                ? formatPanamaDate(customer.firstVisit)
                : "Aún no viene"
            }
          />
          <Row
            label="Próxima cita"
            value={
              customer.nextBooking
                ? `${formatPanamaDate(customer.nextBooking.start_time)}, ${formatPanamaTime(customer.nextBooking.start_time)}`
                : "Ninguna"
            }
          />
        </dl>

        <section aria-labelledby="crm-nota">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h3
              id="crm-nota"
              className="text-[15px] font-semibold text-[#f5f5f7]"
            >
              Nota privada
            </h3>
            <span className="text-[12px] text-[#86868b]">Solo la ves tú</span>
          </div>
          <textarea
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (status.kind !== "idle") setStatus({ kind: "idle" });
            }}
            maxLength={2000}
            rows={3}
            placeholder="Ej.: prefiere degradado bajo, viene con su hijo, alérgico al tinte…"
            className="w-full resize-y rounded-[14px] border border-white/[0.09] bg-[#1a1a1c] px-4 py-3 text-[15px] leading-[1.5] text-[#f5f5f7] placeholder-[#86868b] outline-none transition duration-300 focus:border-white/25 focus:bg-[#222225]"
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <p
              role="status"
              className={`text-[13px] ${status.kind === "error" ? "text-[#ff6961]" : "text-[#34c470]"}`}
            >
              {status.kind === "saved"
                ? "Nota guardada"
                : status.kind === "error"
                  ? status.message
                  : ""}
            </p>
            <button
              type="button"
              onClick={save}
              disabled={pending || !dirty}
              className="bk-tx inline-flex h-11 cursor-pointer items-center rounded-full bg-[#0071e3] px-5 text-[14px] font-medium text-white hover:bg-[#0077ed] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {pending ? "Guardando…" : "Guardar nota"}
            </button>
          </div>
        </section>

        <section aria-labelledby="crm-historial">
          <h3
            id="crm-historial"
            className="mb-2 text-[15px] font-semibold text-[#f5f5f7]"
          >
            Historial
          </h3>
          <ul className="overflow-hidden rounded-[16px] border border-white/[0.09]">
            {customer.history.map((b, i) => (
              <li
                key={b.id}
                className={`flex items-center justify-between gap-3 px-4 py-3 ${i > 0 ? "border-t border-white/[0.08]" : ""}`}
              >
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-medium text-[#f5f5f7]">
                    {b.serviceName}
                  </span>
                  <span className="block text-[13px] text-[#86868b] tabular-nums">
                    {formatPanamaDate(b.start_time)} ·{" "}
                    {formatPanamaTime(b.start_time)}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span
                    className={`block text-[13px] font-medium ${
                      b.status === "cancelled"
                        ? "text-[#ff6961]"
                        : b.status === "pending"
                          ? "text-[#ff9f0a]"
                          : "text-[#f5f5f7]"
                    }`}
                  >
                    {STATUS_LABEL[b.status]}
                  </span>
                  <span className="block text-[13px] text-[#86868b] tabular-nums">
                    {formatUSD(b.total_price)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Sheet>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[14px] border border-white/[0.09] bg-[#1a1a1c] px-3 py-3">
      <dt className="text-[12px] text-[#86868b]">{label}</dt>
      <dd className="mt-0.5 text-[18px] font-semibold text-[#f5f5f7] tabular-nums">
        {value}
      </dd>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-[#86868b]">{label}</dt>
      <dd className="text-right text-[#f5f5f7]">{value}</dd>
    </div>
  );
}
