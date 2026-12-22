import type { OwnerBookingWithDetails } from "@/lib/owner";
import type { BookingSource } from "@/types/database";

/** Cuántos días sin venir para considerar que un cliente "no ha vuelto". */
export const INACTIVE_DAYS = 45;
/** Visitas a partir de las cuales un cliente es frecuente. */
export const FREQUENT_VISITS = 3;

export type CrmSegment = "frecuente" | "nuevo" | "inactivo";

export type CrmBooking = {
  id: string;
  serviceName: string;
  start_time: string;
  end_time: string;
  status: OwnerBookingWithDetails["status"];
  total_price: number | null;
  source: BookingSource;
};

export type CrmCustomer = {
  /** Identificador estable para las notas: u:<cuenta>, t:<teléfono> o n:<nombre> */
  key: string;
  name: string;
  phone: string | null;
  hasAccount: boolean;
  visits: number;
  upcoming: number;
  cancelled: number;
  totalSpent: number;
  firstVisit: string | null;
  lastVisit: string | null;
  nextBooking: CrmBooking | null;
  /** Cómo llegó la primera vez */
  firstSource: BookingSource;
  segments: CrmSegment[];
  /** La más reciente primero */
  history: CrmBooking[];
  note: string;
  lastActivity: string;
};

/** Solo dígitos; los números panameños con prefijo 507 se guardan sin él. */
export function phoneDigits(phone: string | null | undefined): string | null {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length < 7) return null;
  if (digits.length === 11 && digits.startsWith("507")) return digits.slice(3);
  return digits;
}

/** Enlace de WhatsApp: a los números de 7 u 8 dígitos se les añade el prefijo de Panamá. */
export function whatsappUrl(phone: string | null): string | null {
  const digits = phoneDigits(phone);
  if (!digits) return null;
  const full = digits.length <= 8 ? `507${digits}` : digits;
  return `https://wa.me/${full}`;
}

function normalizeName(name: string) {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function buildCustomers(
  bookings: OwnerBookingWithDetails[],
  notes: Map<string, string>,
  now: Date = new Date(),
): CrmCustomer[] {
  const nowMs = now.getTime();
  const people = bookings.filter((b) => !b.isBlocked);

  // Un mismo teléfono es la misma persona, tenga cuenta o haya reservado como invitado.
  const keyByPhone = new Map<string, string>();
  for (const b of people) {
    const digits = phoneDigits(b.contactPhone);
    if (b.customer_id && digits && !keyByPhone.has(digits))
      keyByPhone.set(digits, `u:${b.customer_id}`);
  }

  const keyFor = (b: OwnerBookingWithDetails): string | null => {
    if (b.customer_id) return `u:${b.customer_id}`;
    const digits = phoneDigits(b.contactPhone);
    if (digits) return keyByPhone.get(digits) ?? `t:${digits}`;
    const name = normalizeName(b.contactName ?? "");
    return name.length >= 2 ? `n:${name.slice(0, 100)}` : null;
  };

  const groups = new Map<string, OwnerBookingWithDetails[]>();
  for (const b of people) {
    const key = keyFor(b);
    if (!key) continue;
    const list = groups.get(key);
    if (list) list.push(b);
    else groups.set(key, [b]);
  }

  const customers: CrmCustomer[] = [];
  for (const [key, list] of groups) {
    const sorted = [...list].sort(
      (a, b) => Date.parse(a.start_time) - Date.parse(b.start_time),
    );
    const isPast = (b: OwnerBookingWithDetails) =>
      Date.parse(b.end_time) < nowMs;
    const visits = sorted.filter((b) => b.status === "confirmed" && isPast(b));
    const upcoming = sorted.filter(
      (b) => (b.status === "confirmed" || b.status === "pending") && !isPast(b),
    );
    const withAccount = sorted.find((b) => b.customer_id);
    const named = [...sorted]
      .reverse()
      .find((b) => b.contactName && b.contactName !== "Reserva manual");
    const phone =
      [...sorted].reverse().find((b) => b.contactPhone)?.contactPhone ?? null;

    const firstVisit = visits[0]?.start_time ?? null;
    const lastVisit = visits.at(-1)?.start_time ?? null;
    const daysSinceLast = lastVisit
      ? (nowMs - Date.parse(lastVisit)) / 86_400_000
      : null;
    const daysSinceFirstBooking =
      (nowMs - Date.parse(sorted[0].start_time)) / 86_400_000;

    const segments: CrmSegment[] = [];
    if (visits.length >= FREQUENT_VISITS) segments.push("frecuente");
    if (visits.length <= 1 && daysSinceFirstBooking <= 30)
      segments.push("nuevo");
    if (
      daysSinceLast !== null &&
      daysSinceLast > INACTIVE_DAYS &&
      upcoming.length === 0
    )
      segments.push("inactivo");

    const toItem = (b: OwnerBookingWithDetails): CrmBooking => ({
      id: b.id,
      serviceName: b.serviceName,
      start_time: b.start_time,
      end_time: b.end_time,
      status: b.status,
      total_price: b.total_price,
      source: b.source,
    });

    customers.push({
      key,
      name:
        (withAccount ?? named)?.contactName ?? named?.contactName ?? "Cliente",
      phone,
      hasAccount: Boolean(withAccount),
      visits: visits.length,
      upcoming: upcoming.length,
      cancelled: sorted.filter((b) => b.status === "cancelled").length,
      totalSpent: visits.reduce((sum, b) => sum + (b.total_price ?? 0), 0),
      firstVisit,
      lastVisit,
      nextBooking: upcoming[0] ? toItem(upcoming[0]) : null,
      firstSource: sorted[0].source,
      segments,
      history: [...sorted].reverse().map(toItem),
      note: notes.get(key) ?? "",
      lastActivity: sorted.at(-1)!.start_time,
    });
  }

  // Primero quien tiene la próxima cita más cercana o la actividad más reciente
  return customers.sort(
    (a, b) => Date.parse(b.lastActivity) - Date.parse(a.lastActivity),
  );
}
