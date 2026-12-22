"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import {
  fetchAvailableSlotsForDate,
  isValidDateString,
  isWithinBookingWindow,
} from "@/lib/availability";
import { getAuthContext } from "@/lib/auth";
import { translateError } from "@/lib/errors";
import { markCatalogStale } from "@/lib/refresh-catalog";
import { createClient } from "@/lib/supabase/server";

export type CreateBookingResult =
  | {
      ok: true;
      booking: {
        id: string;
        start_time: string;
        end_time: string;
        total_price: number | null;
        status: string;
      };
    }
  | {
      ok: false;
      error: string;
      code?: "UNAUTHENTICATED" | "FORBIDDEN" | "SLOT_TAKEN" | "VALIDATION";
    };

export async function createCustomerBookingAction(input: {
  serviceId: string;
  dateStr: string;
  startTime: string;
}): Promise<CreateBookingResult> {
  const { user, profile } = await getAuthContext();

  if (!user || !profile) {
    return {
      ok: false,
      error: "Debes iniciar sesión para realizar una reserva.",
      code: "UNAUTHENTICATED",
    };
  }

  if (profile.role !== "customer") {
    return {
      ok: false,
      error: "Necesitas una cuenta de cliente para reservar.",
      code: "FORBIDDEN",
    };
  }

  const serviceId = input.serviceId.trim();
  const dateStr = input.dateStr.trim();
  const startTime = input.startTime.trim();

  if (!serviceId || !isValidDateString(dateStr) || !/^\d{2}:\d{2}$/.test(startTime)) {
    return {
      ok: false,
      error: "Los datos de la reserva no son válidos.",
      code: "VALIDATION",
    };
  }

  if (!isWithinBookingWindow(dateStr, 14)) {
    return {
      ok: false,
      error: "Solo puedes reservar con hasta 14 días de anticipación.",
      code: "VALIDATION",
    };
  }

  const supabase = await createClient();

  // Validación en servidor del horario de apertura y disponibilidad (la BD no valida schedules)
  const availability = await fetchAvailableSlotsForDate(
    supabase,
    serviceId,
    dateStr,
  );

  if (availability.error) {
    return {
      ok: false,
      error: availability.error,
      code: "VALIDATION",
    };
  }

  if (availability.isClosed) {
    return {
      ok: false,
      error: "Este servicio está cerrado en la fecha seleccionada.",
      code: "VALIDATION",
    };
  }

  const matchedSlot = availability.slots.find(
    (slot) => slot.startTime === startTime,
  );

  if (!matchedSlot) {
    return {
      ok: false,
      error: "Ese horario ya está ocupado. Por favor elige otra franja disponible.",
      code: "SLOT_TAKEN",
    };
  }

  // Por reglas de la BD: NO enviar total_price; sí enviar end_time = start_time + duración
  const { data: booking, error: insertError } = await supabase
    .from("bookings")
    .insert({
      service_id: serviceId,
      customer_id: user.id,
      start_time: matchedSlot.startIso,
      end_time: matchedSlot.endIso,
      status: "pending",
    })
    .select("id, start_time, end_time, total_price, status")
    .single();

  if (insertError || !booking) {
    const rawMsg = insertError?.message ?? "";
    const isSlotTaken = rawMsg.includes("Ese horario ya está ocupado");
    return {
      ok: false,
      error: translateError(
        insertError,
        "No pudimos completar tu reserva. Intenta nuevamente.",
      ),
      code: isSlotTaken ? "SLOT_TAKEN" : "VALIDATION",
    };
  }

  revalidatePath("/mis-reservas");
  markCatalogStale();
  return {
    ok: true,
    booking,
  };
}

// Límite simple por IP (por instancia del servidor) para las reservas sin cuenta.
// La base de datos aplica además sus propios límites por teléfono y por servicio.
const GUEST_WINDOW_MS = 10 * 60_000;
const GUEST_MAX_PER_WINDOW = 6;
const guestHits = new Map<string, { count: number; start: number }>();

function guestRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = guestHits.get(ip);
  if (!entry || now - entry.start > GUEST_WINDOW_MS) {
    if (guestHits.size > 5000) guestHits.clear();
    guestHits.set(ip, { count: 1, start: now });
    return false;
  }
  entry.count += 1;
  return entry.count > GUEST_MAX_PER_WINDOW;
}

/**
 * Reserva como invitado: sin cuenta, solo con nombre y teléfono.
 * Queda en estado pendiente hasta que el negocio la confirme, igual que la de un cliente.
 */
export async function createGuestBookingAction(input: {
  serviceId: string;
  dateStr: string;
  startTime: string;
  name: string;
  phone: string;
  /** Campo trampa: las personas no lo ven; si llega con texto, es un bot. */
  website?: string;
}): Promise<CreateBookingResult> {
  const serviceId = input.serviceId.trim();
  const dateStr = input.dateStr.trim();
  const startTime = input.startTime.trim();
  const name = input.name.trim().replace(/\s+/g, " ");
  const phone = input.phone.trim();
  const digits = phone.replace(/\D/g, "");

  if (input.website) {
    return { ok: false, error: "No pudimos completar tu reserva. Intenta nuevamente.", code: "VALIDATION" };
  }
  if (!serviceId || !isValidDateString(dateStr) || !/^\d{2}:\d{2}$/.test(startTime)) {
    return { ok: false, error: "Los datos de la reserva no son válidos.", code: "VALIDATION" };
  }
  if (name.length < 2 || name.length > 80) {
    return { ok: false, error: "Escribe tu nombre.", code: "VALIDATION" };
  }
  if (digits.length < 7 || digits.length > 15) {
    return { ok: false, error: "Escribe un teléfono válido, con sus 8 dígitos.", code: "VALIDATION" };
  }
  if (!isWithinBookingWindow(dateStr, 14)) {
    return { ok: false, error: "Solo puedes reservar con hasta 14 días de anticipación.", code: "VALIDATION" };
  }

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (guestRateLimited(ip)) {
    return {
      ok: false,
      error: "Hiciste varias reservas seguidas. Espera unos minutos o crea una cuenta.",
      code: "VALIDATION",
    };
  }

  const supabase = await createClient();
  const availability = await fetchAvailableSlotsForDate(supabase, serviceId, dateStr);
  if (availability.error) return { ok: false, error: availability.error, code: "VALIDATION" };
  if (availability.isClosed) {
    return { ok: false, error: "Este servicio está cerrado en la fecha seleccionada.", code: "VALIDATION" };
  }
  const matchedSlot = availability.slots.find((slot) => slot.startTime === startTime);
  if (!matchedSlot) {
    return {
      ok: false,
      error: "Ese horario ya está ocupado. Por favor elige otra franja disponible.",
      code: "SLOT_TAKEN",
    };
  }

  const { data, error } = await supabase.rpc("create_guest_booking", {
    p_service_id: serviceId,
    p_start: matchedSlot.startIso,
    p_name: name,
    p_phone: phone,
  });
  const row = data?.[0];

  if (error || !row) {
    const rawMsg = error?.message ?? "";
    return {
      ok: false,
      // Los mensajes de la función ya vienen en español y pensados para la persona.
      error: rawMsg && !/permission|function|schema/i.test(rawMsg) ? rawMsg : "No pudimos completar tu reserva. Intenta nuevamente.",
      code: rawMsg.includes("Ese horario ya está ocupado") ? "SLOT_TAKEN" : "VALIDATION",
    };
  }

  markCatalogStale();
  return {
    ok: true,
    booking: {
      id: row.booking_id,
      start_time: row.slot_start,
      end_time: row.slot_end,
      total_price: row.price,
      status: "pending",
    },
  };
}

export type CancelBookingResult =
  | { ok: true }
  | { ok: false; error: string };

export async function cancelCustomerBookingAction(
  bookingId: string,
): Promise<CancelBookingResult> {
  const { user, profile } = await getAuthContext();

  if (!user || !profile || profile.role !== "customer") {
    return {
      ok: false,
      error: "No tienes permisos para cancelar esta reserva.",
    };
  }

  const trimmedId = bookingId.trim();
  if (!trimmedId) {
    return { ok: false, error: "Reserva no válida." };
  }

  const supabase = await createClient();

  // Verificar que la reserva exista, pertenezca al usuario y permita transición a cancelled
  const { data: existing, error: fetchError } = await supabase
    .from("bookings")
    .select("id, status, customer_id")
    .eq("id", trimmedId)
    .eq("customer_id", user.id)
    .maybeSingle();

  if (fetchError) {
    return { ok: false, error: translateError(fetchError) };
  }

  if (!existing) {
    return { ok: false, error: "No encontramos esa reserva en tu cuenta." };
  }

  if (existing.status === "cancelled") {
    return { ok: false, error: "Esta reserva ya se encuentra cancelada." };
  }

  if (existing.status !== "pending" && existing.status !== "confirmed") {
    return { ok: false, error: "Esta reserva no se puede cancelar." };
  }

  // Por reglas de BD/RLS: actualizar ÚNICAMENTE la columna status
  const { error: updateError } = await supabase
    .from("bookings")
    .update({ status: "cancelled" })
    .eq("id", trimmedId)
    .eq("customer_id", user.id);

  if (updateError) {
    return {
      ok: false,
      error: translateError(
        updateError,
        "No pudimos cancelar la reserva. Intenta nuevamente.",
      ),
    };
  }

  revalidatePath("/mis-reservas");
  markCatalogStale();
  return { ok: true };
}
