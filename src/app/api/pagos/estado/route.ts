import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Estado de un pago del propio negocio (las reglas de la base de datos solo dejan ver los suyos). */
export async function GET(request: NextRequest) {
  const orderId = request.nextUrl.searchParams.get("order") ?? "";
  if (!/^[A-Z0-9]{6,15}$/.test(orderId)) {
    return NextResponse.json({ error: "Orden no válida." }, { status: 400 });
  }
  const supabase = await createClient();
  const { data } = await supabase
    .from("payments")
    .select("status")
    .eq("order_id", orderId)
    .maybeSingle();
  return NextResponse.json(
    { status: data?.status ?? "unknown" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
