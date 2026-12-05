import { NextResponse, type NextRequest } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { friendlyDbError, parsePurpose, publicOrigin } from "@/lib/payments/common";
import {
  createYappyOrder,
  getYappyConfig,
  normalizeYappyPhone,
} from "@/lib/payments/yappy";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** El dueño pulsa el botón de Yappy: se crea el pago en Bookealo y la orden en Yappy. */
export async function POST(request: NextRequest) {
  const { user, profile } = await getAuthContext();
  if (!user || profile?.role !== "business_owner") {
    return NextResponse.json(
      { error: "Solo el dueño del negocio puede hacer este pago." },
      { status: 403 },
    );
  }

  const config = getYappyConfig();
  const admin = createAdminClient();
  if (!config || !admin) {
    return NextResponse.json(
      { error: "El pago con Yappy todavía no está activado." },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    phone?: unknown;
    purpose?: unknown;
  };
  const phone = normalizeYappyPhone(
    typeof body.phone === "string" ? body.phone : "",
  );
  if (!phone) {
    return NextResponse.json(
      { error: "Escribe tu número de Yappy: 8 dígitos que empiezan por 6." },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("start_plan_payment", {
    p_provider: "yappy",
    p_purpose: parsePurpose(body.purpose),
  });
  const payment = data?.[0];
  if (error || !payment) {
    return NextResponse.json(
      {
        error: friendlyDbError(
          error?.message,
          "No pudimos iniciar el pago. Intenta de nuevo.",
        ),
      },
      { status: 400 },
    );
  }

  try {
    const order = await createYappyOrder(config, {
      orderId: payment.order_id,
      amount: Number(payment.amount),
      phone,
      ipnUrl: `${publicOrigin(request)}/api/pagos/yappy/aviso`,
    });
    if (!order.ok) {
      await admin.rpc("settle_plan_payment", {
        p_order_id: payment.order_id,
        p_status: "failed",
      });
      return NextResponse.json({ error: order.error }, { status: 502 });
    }
    return NextResponse.json({
      orderId: payment.order_id,
      transactionId: order.transactionId,
      token: order.token,
      documentName: order.documentName,
    });
  } catch {
    await admin.rpc("settle_plan_payment", {
      p_order_id: payment.order_id,
      p_status: "failed",
    });
    return NextResponse.json(
      { error: "Yappy no respondió. Intenta en unos minutos." },
      { status: 502 },
    );
  }
}
