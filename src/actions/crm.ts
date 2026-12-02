"use server";

import { revalidatePath } from "next/cache";
import { getAuthContext } from "@/lib/auth";
import { translateError } from "@/lib/errors";
import { getOwnerBusinessAndServices } from "@/lib/owner";
import { createClient } from "@/lib/supabase/server";

export type SaveNoteResult =
  { ok: true; savedAt: string } | { ok: false; error: string };

const KEY_PATTERN = /^[utn]:.{1,118}$/;

/** Guarda (o borra, si queda vacía) la nota privada del negocio sobre un cliente. */
export async function saveCustomerNoteAction(
  customerKey: string,
  note: string,
): Promise<SaveNoteResult> {
  const { user, profile } = await getAuthContext();
  if (!user || profile?.role !== "business_owner") {
    return {
      ok: false,
      error: "Solo el dueño del negocio puede guardar notas.",
    };
  }
  if (typeof customerKey !== "string" || !KEY_PATTERN.test(customerKey)) {
    return { ok: false, error: "No encontramos a este cliente." };
  }
  const text = String(note ?? "").trim();
  if (text.length > 2000) {
    return { ok: false, error: "La nota puede tener hasta 2000 caracteres." };
  }

  const { business, error: businessError } = await getOwnerBusinessAndServices(
    user.id,
  );
  if (businessError || !business) {
    return { ok: false, error: "No encontramos tu negocio." };
  }

  const supabase = await createClient();
  const savedAt = new Date().toISOString();
  const { error } = text
    ? await supabase
        .from("customer_notes")
        .upsert({
          business_id: business.id,
          customer_key: customerKey,
          note: text,
          updated_at: savedAt,
        })
    : await supabase
        .from("customer_notes")
        .delete()
        .eq("business_id", business.id)
        .eq("customer_key", customerKey);

  if (error) return { ok: false, error: translateError(error.message) };

  revalidatePath("/panel/clientes");
  return { ok: true, savedAt };
}
