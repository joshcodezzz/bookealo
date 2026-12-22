import { NextResponse } from "next/server";
import { artFor } from "@/lib/art";
import { getAuthContext } from "@/lib/auth";
import { resolveCategory } from "@/lib/categories";
import type { NextBookingPreview, SessionInfo } from "@/lib/session-types";
import { createClient } from "@/lib/supabase/server";

/**
 * Quién visita, para el encabezado de las páginas públicas (que son estáticas). Solo responde a quien
 * tiene la cookie de sesión y solo con sus propios datos: las reglas de la base limitan cada consulta.
 */
type JoinedBooking = { id: string; start_time: string; services: { name: string; businesses: { id: string; name: string; category: string | null; cover_image_url: string | null } | null } | null };

const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  const { user, profile } = await getAuthContext();
  if (!user || !profile) return NextResponse.json({ session: null }, { headers });

  const supabase = await createClient();
  const now = new Date().toISOString();

  const upcoming = async (): Promise<{ bookings: number; next: NextBookingPreview | null }> => {
    if (profile.role === "customer") {
      const { data, count } = await supabase
        .from("bookings")
        .select("id, start_time, services ( name, businesses ( id, name, category, cover_image_url ) )", { count: "exact" })
        .eq("customer_id", user.id)
        .in("status", ["pending", "confirmed"])
        .gte("start_time", now)
        .order("start_time", { ascending: true })
        .limit(1);
      const first = ((data ?? []) as unknown as JoinedBooking[])[0];
      const service = first?.services?.name ?? "Servicio";
      const business = first?.services?.businesses ?? null;
      const name = business?.name ?? "Negocio";
      return {
        bookings: count ?? 0,
        next: first
          ? {
              id: first.id,
              businessId: business?.id ?? null,
              businessName: name,
              serviceName: service,
              cover: business?.cover_image_url ?? artFor(resolveCategory(business?.category, name, service), [name, service]),
              startTime: first.start_time,
            }
          : null,
      };
    }
    if (profile.role === "business_owner") {
      const { count } = await supabase
        .from("bookings")
        .select("id, services!inner ( businesses!inner ( owner_id ) )", { count: "exact", head: true })
        .eq("services.businesses.owner_id", user.id)
        .eq("status", "pending")
        .gte("end_time", now);
      return { bookings: count ?? 0, next: null };
    }
    return { bookings: 0, next: null };
  };

  const unread = async (): Promise<number> => {
    if (profile.role === "super_admin") return 0;
    const { data } = await supabase
      .from("conversations")
      .select("customer_id, last_message_at, last_sender_id, customer_read_at, owner_read_at")
      .not("last_message_at", "is", null)
      .order("last_message_at", { ascending: false })
      .limit(200);
    return (data ?? []).filter((c) => {
      if (!c.last_message_at || c.last_sender_id === user.id) return false;
      const readAt = c.customer_id === user.id ? c.customer_read_at : c.owner_read_at;
      return !readAt || Date.parse(readAt) < Date.parse(c.last_message_at);
    }).length;
  };

  const [{ bookings, next }, unreadCount] = await Promise.all([upcoming(), unread()]);
  const session: SessionInfo = {
    role: profile.role,
    name: profile.full_name?.trim() || user.email || "Tu cuenta",
    email: user.email,
    bookings,
    unread: unreadCount,
    next,
  };
  return NextResponse.json({ session }, { headers });
}
