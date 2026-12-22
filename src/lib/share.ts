/** Fuera de la página, los espacios que no se parten son espacios normales. */
const plain = (text: string) => text.replace(/\u00a0/g, " ");

/** Archivo de calendario de una reserva (ver /api/calendario). */
export function calendarHref(input: { title: string; start: number; end: number; place: string; note: string }): string {
  const params = new URLSearchParams({ titulo: plain(input.title), inicio: String(input.start), fin: String(input.end), lugar: input.place, nota: plain(input.note) });
  return `/api/calendario?${params.toString()}`;
}

/** Chat de WhatsApp con el texto escrito: a un número, o a quien elija la persona si no se pasa ninguno. */
export function whatsappHref(text: string, phone?: string | null): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  // Un número local de 7 u 8 dígitos necesita el código de Panamá.
  const to = digits ? (digits.length <= 8 ? `507${digits}` : digits) : "";
  return `https://wa.me/${to}?text=${encodeURIComponent(plain(text))}`;
}
