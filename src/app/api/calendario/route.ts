/**
 * Archivo de calendario (.ics) de una reserva. Todo llega en la dirección y no se guarda nada: en el
 * iPhone abre directo «Agregar al calendario».
 */
const clean = (value: string | null, max: number) =>
  (value ?? "")
    .slice(0, max)
    .replace(/[\r\n]+/g, " ")
    .replace(/([\\;,])/g, "\\$1");

const stamp = (seconds: number) => new Date(seconds * 1000).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const start = Number(params.get("inicio"));
  const end = Number(params.get("fin"));
  const title = clean(params.get("titulo"), 120);
  if (!title || !Number.isFinite(start) || !Number.isFinite(end) || end <= start || end - start > 86400 || start < 1.7e9 || start > 4e9) {
    return new Response("Datos de la reserva no válidos.", { status: 400 });
  }
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Bookealo//Reservas//ES",
    "BEGIN:VEVENT",
    `UID:${start}-${encodeURIComponent(title).slice(0, 40)}@bookealo`,
    `DTSTAMP:${stamp(Math.floor(Date.now() / 1000))}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${title}`,
    `LOCATION:${clean(params.get("lugar"), 120)}`,
    `DESCRIPTION:${clean(params.get("nota"), 240)}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT2H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${title}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return new Response(`${lines.join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="reserva-bookealo.ics"',
      "Cache-Control": "private, max-age=300",
    },
  });
}
