import type { Metadata } from "next";
import { createClient } from "@supabase/supabase-js";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { GuestTicket, type GuestBooking } from "@/components/booking/GuestTicket";
import { SavedTicketView } from "@/components/booking/SavedTicketView";
import { artFor } from "@/lib/art";
import { getCatalog } from "@/lib/catalog";
import { isMissingFunction } from "@/lib/catalog-bridge";
import { resolveCategory } from "@/lib/categories";
import { getSupabaseEnv } from "@/lib/supabase/env";
import type { Database } from "@/types/database";

// El enlace es una llave personal: fuera de buscadores y sin mandar la dirección a otros sitios.
export const metadata: Metadata = {
  title: "Tu reserva",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function GuestTicketPage({ params }: PageProps<"/reserva/[id]">) {
  await connection();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const { url, publishableKey } = getSupabaseEnv();
  const supabase = createClient<Database>(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.rpc("get_guest_booking", { p_id: id });
  if (isMissingFunction(error)) return <SavedTicketView id={id} />;
  if (error) throw new Error(error.message);
  if (!data) notFound();
  const booking = data as unknown as GuestBooking;
  const { business } = booking;
  const { businesses } = await getCatalog();
  const listed = businesses.find((b) => b.id === business.id);
  const cover = listed?.cover ?? artFor(resolveCategory(null, business.name, booking.service), [business.name, booking.service]);
  // El catálogo también reconoce las demostraciones cargadas antes de que existiera la columna is_demo.
  return <GuestTicket booking={{ ...booking, business: { ...business, demo: business.demo || listed?.demo === true } }} cover={cover} />;
}
