import { NextResponse, type NextRequest } from "next/server";
import { publicOrigin } from "@/lib/payments/common";
import { consultTilopayOrder, getTilopayConfig } from "@/lib/payments/tilopay";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Tilopay devuelve al dueño aquí con ?order=…&code=…. Esos datos no se creen tal cual:
 * se consulta la orden en Tilopay y solo con su respuesta se activa el plan.
 */
export async function GET(request: NextRequest) {
  const back = (result: string) => NextResponse.redirect(`${publicOrigin(request)}/panel/plan?pago=${result}`, 303);

  const orderId = request.nextUrl.searchParams.get("order") ?? "";
  if (!/^[A-Z0-9]{6,15}$/.test(orderId)) return back("error");

  const config = getTilopayConfig();
  const admin = createAdminClient();
  if (!config || !admin) return back("error");

  const { data: payment } = await admin
    .from("payments")
    .select("order_id, amount, status, provider")
    .eq("order_id", orderId)
    .maybeSingle();
  if (!payment || payment.provider !== "tilopay") return back("error");
  if (payment.status === "paid") return back("ok");

  const result = await consultTilopayOrder(config, orderId).catch(() => null);
  if (!result) return back("pendiente");

  const amountMatches = result.amount === null || Math.abs(result.amount - Number(payment.amount)) < 0.005;
  const currencyMatches = !result.currency || result.currency.toUpperCase() === "USD";

  if (result.approved && amountMatches && currencyMatches) {
    await admin.rpc("settle_plan_payment", { p_order_id: orderId, p_status: "paid", p_provider_ref: result.auth });
    return back("ok");
  }

  await admin.rpc("settle_plan_payment", { p_order_id: orderId, p_status: "failed", p_provider_ref: result.auth });
  return back("fallo");
}
