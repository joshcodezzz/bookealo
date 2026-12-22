import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { buildReminderEmail, formatWhen, missingEmailConfig, sendEmail, type EmailPayload } from "@/lib/reminders/email";
import {
  missingWhatsAppConfig,
  normalizePhone,
  ownerTemplate,
  sendWhatsAppOwnerAlert,
  sendWhatsAppReminder,
  type ReminderParams,
} from "@/lib/reminders/whatsapp";
import type { Database, ReminderKind } from "@/types/database";

/**
 * Envía los avisos en cola (correo y WhatsApp). Lo llama Supabase (pg_net) cada 5 minutos y en
 * cuanto se confirma o cancela una reserva, con:
 *   Authorization: Bearer <clave interna>
 * La clave la genera la base y vive en Vault (`reminders_cron_secret`); aquí se lee con la clave de
 * servicio para compararla. También se acepta CRON_SECRET si está configurado en Vercel.
 *
 * Variables de entorno (solo servidor):
 *   SUPABASE_SERVICE_ROLE_KEY   lee la cola (tiene correos y teléfonos)
 *   RESEND_API_KEY, EMAIL_FROM  correos (ver src/lib/reminders/email.ts)
 *   WHATSAPP_*                  opcional (ver src/lib/reminders/whatsapp.ts)
 *
 * Sin correo configurado, los correos se quedan en cola sin tocarse. Sin WhatsApp configurado, los
 * avisos de WhatsApp se marcan como omitidos para no acumularse.
 */

function sameSecret(received: string, expected: string): boolean {
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

const BATCH = 40;
const MAX_ATTEMPTS = 3;
const TIMED: ReminderKind[] = ["24h", "2h", "30m"];
/** Un aviso de confirmación o cancelación con más de un día ya no tiene sentido. */
const EVENT_TTL_MS = 24 * 60 * 60 * 1000;

export async function POST(request: Request) {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!serviceKey || !supabaseUrl) {
    return NextResponse.json({ error: "No configurado", missing: ["SUPABASE_SERVICE_ROLE_KEY"] }, { status: 503 });
  }

  const supabase = createClient<Database>(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  const { data: dbSecret } = await supabase.rpc("reminders_cron_secret");
  const accepted = [typeof dbSecret === "string" ? dbSecret : null, process.env.CRON_SECRET ?? null].filter(
    (value): value is string => Boolean(value),
  );
  const header = request.headers.get("authorization") ?? "";
  if (accepted.length === 0 || !accepted.some((secret) => sameSecret(header, `Bearer ${secret}`))) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const emailReady = missingEmailConfig().length === 0;
  const whatsappReady = missingWhatsAppConfig().length === 0;

  let query = supabase
    .from("booking_reminders")
    .select("id, booking_id, kind, channel, recipient, due_at, to_phone, to_email, params, attempts")
    .eq("status", "queued")
    .lte("due_at", new Date().toISOString())
    .order("due_at", { ascending: true })
    .limit(BATCH);
  // Sin correo configurado, no se leen los correos: se quedan en cola para cuando esté listo.
  if (!emailReady) query = query.neq("channel", "email");

  const { data: queued, error } = await query;
  if (error) return NextResponse.json({ error: "No se pudo leer la cola" }, { status: 500 });
  if (!queued || queued.length === 0) {
    return NextResponse.json({ sent: 0, failed: 0, skipped: 0, email: emailReady, whatsapp: whatsappReady });
  }

  const { data: bookings } = await supabase
    .from("bookings")
    .select("id, status, start_time")
    .in("id", [...new Set(queued.map((r) => r.booking_id))]);
  const bookingById = new Map((bookings ?? []).map((b) => [b.id, b]));

  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const reminder of queued) {
    const booking = bookingById.get(reminder.booking_id);
    const skip = async (reason: string) => {
      skipped += 1;
      await supabase.from("booking_reminders").update({ status: "skipped", error: reason }).eq("id", reminder.id);
    };

    if (!booking) {
      await skip("La reserva ya no existe");
      continue;
    }

    // Se vuelve a comprobar la reserva justo antes de enviar.
    if (TIMED.includes(reminder.kind)) {
      if (booking.status !== "confirmed") {
        await skip("Reserva cancelada");
        continue;
      }
      if (Date.parse(booking.start_time) <= Date.now()) {
        await skip("La reserva ya empezó");
        continue;
      }
    } else {
      if (Date.now() - Date.parse(reminder.due_at) > EVENT_TTL_MS) {
        await skip("Aviso vencido");
        continue;
      }
      const stillValid =
        reminder.kind === "cancelled"
          ? booking.status === "cancelled"
          : reminder.kind === "new_booking"
            ? booking.status === "confirmed" || booking.status === "pending"
            : booking.status === "confirmed";
      if (!stillValid) {
        await skip("La reserva cambió de estado");
        continue;
      }
    }

    let result: { ok: true } | { ok: false; error: string };

    if (reminder.channel === "email") {
      if (!reminder.to_email) {
        await skip("Sin correo");
        continue;
      }
      const email = buildReminderEmail(reminder.kind, reminder.recipient, (reminder.params ?? {}) as EmailPayload);
      result = await sendEmail(reminder.to_email, email, `bookealo-${reminder.id}`);
    } else {
      if (!whatsappReady) {
        await skip("WhatsApp sin configurar");
        continue;
      }
      const phone = normalizePhone(reminder.to_phone);
      if (!phone) {
        await skip("Teléfono inválido");
        continue;
      }
      if (reminder.recipient === "owner") {
        if (!ownerTemplate()) {
          await skip("Falta la plantilla de WhatsApp del dueño");
          continue;
        }
        const p = (reminder.params ?? {}) as EmailPayload;
        const when = formatWhen(p.start);
        result = await sendWhatsAppOwnerAlert(phone, {
          business: p.business,
          customer: p.customer,
          service: p.service,
          date: when.date,
          time: when.time,
        });
      } else {
        result = await sendWhatsAppReminder(phone, (reminder.params ?? {}) as ReminderParams);
      }
    }

    const attempts = reminder.attempts + 1;
    if (result.ok) {
      sent += 1;
      await supabase
        .from("booking_reminders")
        .update({ status: "sent", sent_at: new Date().toISOString(), attempts, error: null })
        .eq("id", reminder.id);
    } else {
      failed += 1;
      await supabase
        .from("booking_reminders")
        .update({ status: attempts >= MAX_ATTEMPTS ? "failed" : "queued", attempts, error: result.error })
        .eq("id", reminder.id);
    }
  }

  return NextResponse.json({ sent, failed, skipped, email: emailReady, whatsapp: whatsappReady });
}
