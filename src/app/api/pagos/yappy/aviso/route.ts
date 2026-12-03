import { NextResponse, type NextRequest } from "next/server";
import { getYappyConfig, verifyYappyHash, yappyStatusToPayment } from "@/lib/payments/yappy";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Aviso instantáneo de pago (IPN) de Yappy: GET ?orderId&status&domain&hash[&confirmationNumber].
 * Solo se acepta si la firma coincide con la clave secreta del comercio.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const orderId = params.get("orderId") ?? "";
  const status = params.get("status") ?? "";
  const domain = params.get("domain") ?? "";
  const hash = params.get("hash") ?? params.get("Hash") ?? "";
  const confirmation = params.get("confirmationNumber");

  const config = getYappyConfig();
  const admin = createAdminClient();
  if (!config || !admin) return NextResponse.json({ success: false }, { status: 503 });

  if (!orderId || !status || !domain || !hash || !verifyYappyHash(config.secretKey, { orderId, status, domain, hash })) {
    return NextResponse.json({ success: false }, { status: 400 });
  }

  const next = yappyStatusToPayment(status);
  if (!next) return NextResponse.json({ success: false }, { status: 400 });

  const { error } = await admin.rpc("settle_plan_payment", {
    p_order_id: orderId,
    p_status: next,
    p_provider_ref: confirmation,
  });
  if (error) return NextResponse.json({ success: false }, { status: 500 });

  return NextResponse.json({ success: true });
}
