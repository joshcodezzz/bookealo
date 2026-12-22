import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import { requireRole } from "@/lib/auth";
import { formatPanamaDate, formatPanamaTime } from "@/lib/dates";
import { maskEmail, missingEmailConfig } from "@/lib/reminders/email";
import { missingWhatsAppConfig } from "@/lib/reminders/whatsapp";
import { createClient } from "@/lib/supabase/server";
import type { ReminderKind, ReminderStatus } from "@/types/database";

export const metadata: Metadata = {
  title: "Recordatorios",
};

const KIND_LABELS: Record<ReminderKind, string> = {
  "24h": "24 horas antes",
  "2h": "2 horas antes",
  "30m": "30 minutos antes",
  confirm: "Confirmación",
  new_booking: "Reserva nueva (dueño)",
  cancelled: "Cancelación",
};

const STATUS: Record<ReminderStatus, { label: string; tone: string }> = {
  queued: { label: "En cola", tone: "text-[#ff9f0a] border-[#ff9f0a]/40" },
  sent: { label: "Enviado", tone: "text-[#34c470] border-[#34c470]/40" },
  failed: { label: "Falló", tone: "text-[#ff6961] border-[#ff6961]/40" },
  skipped: { label: "Omitido", tone: "text-[#86868b] border-white/15" },
};

/** Muestra solo los últimos 4 dígitos del teléfono. */
function maskPhone(phone: string | null): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  return digits.length >= 4 ? `•••• ${digits.slice(-4)}` : "Sin teléfono";
}

export default async function AdminRecordatoriosPage() {
  await requireRole(["super_admin"], "/admin/recordatorios");

  const supabase = await createClient();
  const { data: reminders, error } = await supabase
    .from("booking_reminders")
    .select("id, kind, channel, recipient, due_at, to_name, to_phone, to_email, message, status, error, attempts, sent_at")
    .order("due_at", { ascending: false })
    .limit(100);

  const serviceMissing = process.env.SUPABASE_SERVICE_ROLE_KEY ? [] : ["SUPABASE_SERVICE_ROLE_KEY"];
  const emailMissing = [...serviceMissing, ...missingEmailConfig()];
  const whatsappMissing = [...serviceMissing, ...missingWhatsAppConfig()];
  const rows = reminders ?? [];
  const count = (status: ReminderStatus) => rows.filter((r) => r.status === status).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Super Admin"
        title="Recordatorios"
        subtitle="Correos de confirmación, cancelación y recordatorio, y avisos por WhatsApp."
        action={
          <Link href="/admin" className="text-[14px] text-[#2997ff] hover:underline">
            Volver a administración
          </Link>
        }
      />

      <div className="grid gap-4 min-[900px]:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-[17px] font-semibold text-[#f5f5f7]">
            {emailMissing.length === 0 ? "Correo conectado" : "El correo todavía no está conectado"}
          </h2>
          <p className="mt-1 text-[14px] leading-[1.47] text-[#86868b]">
            {emailMissing.length === 0
              ? "Confirmaciones, cancelaciones y recordatorios de 24 y 2 horas salen solos para los clientes con cuenta."
              : "Los correos se arman y esperan «En cola». Salen en cuanto completes la configuración."}
          </p>
          {emailMissing.length > 0 && (
            <p className="mt-3 text-[13px] text-[#86868b]">
              Falta en Vercel: <span className="text-[#f5f5f7]">{emailMissing.join(", ")}</span>
            </p>
          )}
        </Card>
        <Card className="p-5">
          <h2 className="text-[17px] font-semibold text-[#f5f5f7]">
            {whatsappMissing.length === 0 ? "WhatsApp conectado" : "WhatsApp sin conectar (opcional)"}
          </h2>
          <p className="mt-1 text-[14px] leading-[1.47] text-[#86868b]">
            {whatsappMissing.length === 0
              ? "Los recordatorios de 24 horas, 2 horas y 30 minutos también salen por WhatsApp."
              : "Mientras no esté conectado, los avisos de WhatsApp se marcan como omitidos."}
          </p>
          {whatsappMissing.length > 0 && (
            <p className="mt-3 text-[13px] text-[#86868b]">
              Falta en Vercel: <span className="text-[#f5f5f7]">{whatsappMissing.join(", ")}</span>
            </p>
          )}
        </Card>
      </div>

      {error ? (
        <p role="alert" className="rounded-[14px] border border-[#ff6961]/40 px-4 py-3 text-[14px] text-[#ff6961]">
          No se pudo leer la cola. Si la tabla aún no existe, aplica la migración de recordatorios en Supabase.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 min-[900px]:grid-cols-4">
            {(Object.keys(STATUS) as ReminderStatus[]).map((status) => (
              <Card key={status} className="p-5">
                <p className="text-[13px] font-medium text-[#86868b]">{STATUS[status].label}</p>
                <p className="mt-2 text-[32px] font-semibold leading-none text-[#f5f5f7] tabular-nums">{count(status)}</p>
              </Card>
            ))}
          </div>

          {rows.length === 0 ? (
            <Card className="p-6">
              <p className="text-[15px] text-[#86868b]">
                Todavía no hay avisos. Aparecen aquí cuando se confirma o cancela una reserva, y cuando le faltan 24
                horas o 2 horas.
              </p>
            </Card>
          ) : (
            <ul className="space-y-3">
              {rows.map((r) => (
                <li key={r.id}>
                  <Card className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[15px] font-medium text-[#f5f5f7]">
                        {r.to_name ?? "Cliente"} ·{" "}
                        {r.channel === "email" ? maskEmail(r.to_email) : maskPhone(r.to_phone)}
                      </p>
                      <span className={`rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${STATUS[r.status].tone}`}>
                        {STATUS[r.status].label}
                      </span>
                    </div>
                    <p className="mt-1 text-[13px] text-[#86868b] tabular-nums">
                      {r.channel === "email" ? "Correo" : "WhatsApp"} · {KIND_LABELS[r.kind]} · programado {formatPanamaDate(r.due_at)} {formatPanamaTime(r.due_at)}
                      {r.attempts > 0 ? ` · ${r.attempts} intento(s)` : ""}
                    </p>
                    <p className="mt-2 text-[14px] leading-[1.45] text-[#f5f5f7]/85">{r.message}</p>
                    {r.error && <p className="mt-1.5 text-[13px] text-[#ff9f0a]">{r.error}</p>}
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
