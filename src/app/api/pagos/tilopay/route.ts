import { NextResponse, type NextRequest } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { getOwnerBusinessAndServices } from "@/lib/owner";
import { friendlyDbError, parsePurpose, publicOrigin } from "@/lib/payments/common";
import {
  createTilopayCheckout,
  getTilopayConfig,
  splitName,
} from "@/lib/payments/tilopay";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** El dueño elige pagar con tarjeta: se crea el pago y se devuelve el formulario seguro de Tilopay. */
export async function POST(request: NextRequest) {
  const { user, profile } = await getAuthContext();
  if (!user || profile?.role !== "business_owner") {
    return NextResponse.json(
      { error: "Solo el dueño del negocio puede hacer este pago." },
      { status: 403 },
    );
  }

  const config = getTilopayConfig();
  const admin = createAdminClient();
  if (!config || !admin) {
    return NextResponse.json(
      { error: "El pago con tarjeta todavía no está activado." },
      { status: 503 },
    );
  }
  if (!user.email) {
    return NextResponse.json(
      { error: "Tu cuenta necesita un correo para recibir el comprobante." },
      { status: 400 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as { purpose?: unknown };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("start_plan_payment", {
    p_provider: "tilopay",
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

  const { business } = await getOwnerBusinessAndServices(user.id);
  const { firstName, lastName } = splitName(profile.full_name);

  try {
    const checkout = await createTilopayCheckout(config, {
      orderId: payment.order_id,
      amount: Number(payment.amount),
      redirectUrl: `${publicOrigin(request)}/api/pagos/tilopay/retorno`,
      payer: {
        firstName,
        lastName,
        email: user.email,
        phone:
          (profile.phone ?? business?.phone ?? "00000000")
            .replace(/[^\d+]/g, "")
            .slice(0, 20) || "00000000",
        city: business?.zone?.slice(0, 60) || "Panamá",
      },
    });
    if (!checkout.ok) {
      await admin.rpc("settle_plan_payment", {
        p_order_id: payment.order_id,
        p_status: "failed",
      });
      return NextResponse.json({ error: checkout.error }, { status: 502 });
    }
    return NextResponse.json({ url: checkout.url });
  } catch {
    await admin.rpc("settle_plan_payment", {
      p_order_id: payment.order_id,
      p_status: "failed",
    });
    return NextResponse.json(
      { error: "Tilopay no respondió. Intenta en unos minutos." },
      { status: 502 },
    );
  }
}
