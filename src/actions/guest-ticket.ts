"use server";

import { createClient } from "@/lib/supabase/server";
import { markCatalogStale } from "@/lib/refresh-catalog";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Cancela una reserva hecha sin cuenta. El id es la llave: solo lo tienen quien reservó y el negocio. */
export async function cancelGuestBookingAction(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!UUID.test(id)) return { ok: false, error: "Reserva no válida." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_guest_booking", { p_id: id });
  if (error) return { ok: false, error: /reserva/i.test(error.message) ? error.message : "No pudimos cancelar. Inténtalo otra vez." };
  markCatalogStale();
  return { ok: true };
}
