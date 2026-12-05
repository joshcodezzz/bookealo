import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  PlanCheckout,
  type PlanPayment,
} from "@/components/panel/PlanCheckout";
import { CalendarIcon } from "@/components/ui/Icons";
import { EmptyState } from "@/components/ui/States";
import { requireRole } from "@/lib/auth";
import { getOwnerBusinessAndServices } from "@/lib/owner";
import { getTilopayConfig } from "@/lib/payments/tilopay";
import { getYappyConfig } from "@/lib/payments/yappy";
import { isFeaturedActive } from "@/lib/featured";
import { resolvePlan } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Tu plan",
};

const RESULT_MESSAGES: Record<
  string,
  { tone: "ok" | "error" | "info"; text: string }
> = {
  ok: { tone: "ok", text: "Pago recibido. Ya quedó activo en tu negocio." },
  fallo: {
    tone: "error",
    text: "El pago no se completó. No se te cobró nada; puedes intentarlo de nuevo.",
  },
  pendiente: {
    tone: "info",
    text: "Estamos confirmando tu pago con el banco. Recarga esta página en un minuto.",
  },
  error: {
    tone: "error",
    text: "No pudimos confirmar el pago. Si se te cobró, escríbenos y lo revisamos.",
  },
};

export default async function PlanPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { user, profile } = await requireRole(
    ["business_owner"],
    "/panel/plan",
  );
  const { business } = await getOwnerBusinessAndServices(user.id);
  const { pago, producto } = await searchParams;

  if (!business) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Panel del dueño" title="Tu plan" />
        <EmptyState
          icon={<CalendarIcon className="h-5 w-5" />}
          title="Aún no tienes un negocio asignado"
          description="Cuando tu negocio esté activo podrás elegir tu plan aquí."
        />
      </div>
    );
  }

  const supabase = await createClient();
  const [planRes, paymentsRes] = await Promise.all([
    supabase
      .from("businesses")
      .select("plan, plan_expires_at, featured_until")
      .eq("id", business.id)
      .maybeSingle(),
    supabase
      .from("payments")
      .select("order_id, purpose, provider, amount, status, created_at, paid_at")
      .eq("business_id", business.id)
      .order("created_at", { ascending: false })
      .limit(6),
  ]);

  const plan = resolvePlan(planRes.data?.plan, planRes.data?.plan_expires_at);
  const expiresAt =
    plan === "pro" ? (planRes.data?.plan_expires_at ?? null) : null;
  const featuredUntil = isFeaturedActive(planRes.data?.featured_until)
    ? (planRes.data?.featured_until ?? null)
    : null;
  const yappy = getYappyConfig();
  const tilopayReady = Boolean(getTilopayConfig());
  const serverReady = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  const message = typeof pago === "string" ? RESULT_MESSAGES[pago] : undefined;

  const payments: PlanPayment[] = (paymentsRes.data ?? []).map((p) => ({
    orderId: p.order_id,
    purpose: p.purpose,
    provider: p.provider,
    amount: Number(p.amount),
    status: p.status,
    createdAt: p.created_at,
    paidAt: p.paid_at,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Panel del dueño"
        title="Tu plan"
        subtitle="Pro te muestra cuánto generas y quiénes son tus clientes fieles. Destacado te pone primero donde te buscan."
      />
      <PlanCheckout
        plan={plan}
        expiresAt={expiresAt}
        featuredUntil={featuredUntil}
        initialProduct={producto === "destacado" ? "featured" : undefined}
        defaultPhone={profile.phone ?? ""}
        yappyCdn={serverReady && yappy ? yappy.cdn : null}
        yappyTest={Boolean(yappy && !yappy.live)}
        cardReady={serverReady && tilopayReady}
        payments={payments}
        message={message ?? null}
      />
    </div>
  );
}
