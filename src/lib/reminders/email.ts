/**
 * Correos de Bookealo: confirmación, reserva nueva (al dueño), cancelación y recordatorios.
 * Se envían con Resend (https://resend.com).
 *
 * Variables de entorno (solo servidor):
 *   RESEND_API_KEY   clave de la cuenta de Resend
 *   EMAIL_FROM       remitente, por ejemplo "Bookealo <reservas@bookealo.pa>" (dominio verificado en Resend)
 *   APP_URL          dirección pública del sitio, para los enlaces (opcional)
 */

export type EmailKind = "confirm" | "new_booking" | "cancelled" | "24h" | "2h" | "30m";
export type EmailRecipient = "customer" | "owner";

/** Lo que guarda la base en booking_reminders.params para los correos. */
export type EmailPayload = {
  name?: string;
  customer?: string;
  business?: string;
  service?: string;
  zone?: string | null;
  maps_url?: string | null;
  start?: string;
  price?: number | string | null;
  /** Aviso al dueño: true si llegó como solicitud que debe confirmar. */
  pending?: boolean;
};

export type BuiltEmail = { subject: string; html: string; text: string };
export type SendResult = { ok: true } | { ok: false; error: string };

const DEFAULT_ORIGIN = "https://bookealo-seven.vercel.app";

/** Nombres de las variables que faltan para enviar correos (nunca sus valores). */
export function missingEmailConfig(): string[] {
  return ["RESEND_API_KEY", "EMAIL_FROM"].filter((name) => !process.env[name]);
}

/** ¿Los correos salen de verdad? Las páginas públicas solo los prometen si es así. */
export function emailsReady(): boolean {
  return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY) && missingEmailConfig().length === 0;
}

export function appOrigin(): string {
  return process.env.APP_URL?.trim().replace(/\/+$/, "") || DEFAULT_ORIGIN;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** "martes 6 de abril" y "4:30 p. m." en hora de Panamá. */
export function formatWhen(startIso: string | undefined): { date: string; time: string } {
  const date = startIso ? new Date(startIso) : null;
  if (!date || Number.isNaN(date.getTime())) return { date: "", time: "" };
  const day = new Intl.DateTimeFormat("es-PA", {
    timeZone: "America/Panama",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
  const time = new Intl.DateTimeFormat("es-PA", {
    timeZone: "America/Panama",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
  return { date: day, time: time.replace(/\s/g, " ") };
}

function formatPrice(price: EmailPayload["price"]): string {
  const value = typeof price === "string" ? Number(price) : price;
  if (value === null || value === undefined || !Number.isFinite(value)) return "";
  return `USD ${Number.isInteger(value) ? value : value.toFixed(2)}`;
}

/** Solo enlaces web: lo que llega de la base nunca debe poder ser `javascript:` u otro esquema. */
function safeUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

/** Termina la frase con un punto, sin duplicarlo cuando acaba en "p. m.". */
function sentence(text: string): string {
  return text.endsWith(".") ? text : `${text}.`;
}

type Copy = { subject: string; heading: string; intro: string; note?: string; cta: string; path: string };

function copyFor(
  kind: EmailKind,
  recipient: EmailRecipient,
  p: Required<Pick<EmailPayload, "name" | "customer" | "business" | "service">>,
  when: { date: string; time: string },
  pending = false,
): Copy {
  const at = when.date ? `${when.date} a las ${when.time}` : "";

  if (recipient === "owner") {
    if (kind === "cancelled") {
      return {
        subject: `Se canceló una reserva: ${p.service}${when.date ? `, ${when.date}` : ""}`,
        heading: "Se canceló una reserva",
        intro: `${sentence(`${p.customer} canceló su reserva de ${p.service}${at ? ` del ${at}` : ""}`)} Ese horario quedó libre otra vez.`,
        cta: "Ver mi agenda",
        path: "/panel",
      };
    }
    if (pending) {
      return {
        subject: `Solicitud nueva: ${p.service}${when.date ? `, ${when.date} ${when.time}` : ""}`,
        heading: "Tienes una solicitud nueva",
        intro: sentence(`${p.customer} quiere reservar ${p.service}${at ? ` para el ${at}` : ""}`),
        note: "Confírmala o recházala desde tu panel. Mientras más rápido respondas, más fácil es que el cliente vuelva.",
        cta: "Responder solicitud",
        path: "/panel",
      };
    }
    return {
      subject: `Reserva nueva: ${p.service}${when.date ? `, ${when.date} ${when.time}` : ""}`,
      heading: "Tienes una reserva nueva",
      intro: sentence(`${p.customer} reservó ${p.service}${at ? ` para el ${at}` : ""}`),
      cta: "Ver mi agenda",
      path: "/panel",
    };
  }

  switch (kind) {
    case "confirm":
      return {
        subject: `Reserva confirmada: ${p.service} en ${p.business}`,
        heading: "Tu reserva está confirmada",
        intro: sentence(`Hola ${p.name}, te esperamos en ${p.business}${at ? ` el ${at}` : ""}`),
        note: "Te recordaremos un día antes y 2 horas antes. Si no puedes ir, cancela desde Mis reservas para liberar el horario.",
        cta: "Ver mis reservas",
        path: "/mis-reservas",
      };
    case "cancelled":
      return {
        subject: `Reserva cancelada: ${p.service} en ${p.business}`,
        heading: "Tu reserva fue cancelada",
        intro: sentence(`Hola ${p.name}, la reserva de ${p.service} en ${p.business}${at ? ` del ${at}` : ""} quedó cancelada`),
        note: "Si fue un error, puedes volver a reservar desde la página del negocio.",
        cta: "Buscar otro horario",
        path: "/",
      };
    case "24h":
      return {
        subject: `Mañana tienes reserva en ${p.business}`,
        heading: "Tu reserva es mañana",
        intro: sentence(`Hola ${p.name}, te recordamos tu reserva de ${p.service} en ${p.business}${at ? ` el ${at}` : ""}`),
        note: "Si no puedes ir, cancela desde Mis reservas para que otra persona pueda usar el horario.",
        cta: "Ver mis reservas",
        path: "/mis-reservas",
      };
    case "2h":
      return {
        subject: `Tu reserva en ${p.business} es en 2 horas`,
        heading: "Tu reserva es en 2 horas",
        intro: sentence(`Hola ${p.name}, ${p.business} te espera${when.time ? ` a las ${when.time}` : ""} para ${p.service}`),
        cta: "Ver mis reservas",
        path: "/mis-reservas",
      };
    case "30m":
    default:
      return {
        subject: `Tu reserva en ${p.business} es en 30 minutos`,
        heading: "Tu reserva es en 30 minutos",
        intro: sentence(`Hola ${p.name}, ${p.business} te espera${when.time ? ` a las ${when.time}` : ""} para ${p.service}`),
        cta: "Ver mis reservas",
        path: "/mis-reservas",
      };
  }
}

/** Arma asunto, HTML y texto plano. Todo lo que viene de la base se escapa. */
export function buildReminderEmail(kind: EmailKind, recipient: EmailRecipient, payload: EmailPayload, origin = appOrigin()): BuiltEmail {
  const p = {
    name: payload.name?.trim() || "cliente",
    customer: payload.customer?.trim() || "Un cliente",
    business: payload.business?.trim() || "el negocio",
    service: payload.service?.trim() || "tu servicio",
  };
  const when = formatWhen(payload.start);
  const copy = copyFor(kind, recipient, p, when, payload.pending === true);
  const price = formatPrice(payload.price);
  const maps = safeUrl(payload.maps_url);
  const link = `${origin}${copy.path}`;

  const rows: [string, string][] = [
    ["Servicio", p.service],
    ["Negocio", p.business],
    ...(when.date ? ([["Cuándo", `${when.date}, ${when.time}`]] as [string, string][]) : []),
    ...(payload.zone ? ([["Dónde", payload.zone]] as [string, string][]) : []),
    ...(price ? ([["Precio", price]] as [string, string][]) : []),
  ];

  const rowsHtml = rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 0;color:#6e6e73;font-size:14px;width:96px;vertical-align:top">${escapeHtml(label)}</td><td style="padding:6px 0;color:#1d1d1f;font-size:14px;font-weight:600">${escapeHtml(value)}</td></tr>`,
    )
    .join("");

  const html = `<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(copy.subject)}</title></head>
<body style="margin:0;padding:0;background:#f5f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1d1d1f">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f7;padding:32px 16px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
<tr><td style="padding:0 4px 16px;font-size:19px;font-weight:600;letter-spacing:-0.03em;color:#1d1d1f">Bookealo</td></tr>
<tr><td style="background:#ffffff;border-radius:18px;padding:28px 28px 24px;border:1px solid #e5e5ea">
<h1 style="margin:0 0 10px;font-size:24px;line-height:1.2;font-weight:600;letter-spacing:-0.02em;color:#1d1d1f">${escapeHtml(copy.heading)}</h1>
<p style="margin:0 0 20px;font-size:16px;line-height:1.5;color:#1d1d1f">${escapeHtml(copy.intro)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e5e5ea;border-bottom:1px solid #e5e5ea;margin:0 0 20px;padding:8px 0">${rowsHtml}</table>
${copy.note ? `<p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#6e6e73">${escapeHtml(copy.note)}</p>` : ""}
<a href="${escapeHtml(link)}" style="display:inline-block;background:#0071e3;color:#ffffff;text-decoration:none;font-size:16px;font-weight:500;padding:12px 22px;border-radius:999px">${escapeHtml(copy.cta)}</a>
${maps && recipient === "customer" && kind !== "cancelled" ? `<p style="margin:16px 0 0;font-size:14px"><a href="${escapeHtml(maps)}" style="color:#0066cc;text-decoration:none">Cómo llegar ›</a></p>` : ""}
</td></tr>
<tr><td style="padding:16px 4px 0;font-size:12px;line-height:1.5;color:#86868b">Recibes este correo porque tienes una cuenta en Bookealo. Panamá.</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  const text = [
    copy.heading,
    "",
    copy.intro,
    "",
    ...rows.map(([label, value]) => `${label}: ${value}`),
    ...(copy.note ? ["", copy.note] : []),
    "",
    `${copy.cta}: ${link}`,
    ...(maps && recipient === "customer" && kind !== "cancelled" ? [`Cómo llegar: ${maps}`] : []),
    "",
    "Bookealo · Panamá",
  ].join("\n");

  return { subject: copy.subject, html, text };
}

/** Envía un correo con Resend. `idempotencyKey` evita duplicados si el envío se reintenta. */
export async function sendEmail(to: string, email: BuiltEmail, idempotencyKey: string): Promise<SendResult> {
  const missing = missingEmailConfig();
  if (missing.length > 0) return { ok: false, error: `Correo sin configurar: falta ${missing.join(", ")}` };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [to],
        subject: email.subject,
        html: email.html,
        text: email.text,
      }),
      signal: controller.signal,
    });
    if (response.ok) return { ok: true };
    const detail = await response.text().catch(() => "");
    return { ok: false, error: `Resend respondió ${response.status}${detail ? `: ${detail.slice(0, 160)}` : ""}` };
  } catch (error) {
    return { ok: false, error: error instanceof Error && error.name === "AbortError" ? "Resend no respondió a tiempo" : "No se pudo conectar con Resend" };
  } finally {
    clearTimeout(timer);
  }
}

/** Muestra el correo sin exponerlo entero: "ma•••@gmail.com". */
export function maskEmail(email: string | null | undefined): string {
  const [user, domain] = (email ?? "").split("@");
  if (!user || !domain) return "Sin correo";
  return `${user.slice(0, 2)}•••@${domain}`;
}
