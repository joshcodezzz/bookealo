/** Planes de suscripción de un negocio (columna `businesses.plan`). */
export type BusinessPlan = "gratis" | "pro";

export const PLAN_LABELS: Record<BusinessPlan, string> = {
  gratis: "Plan Gratis",
  pro: "Plan Pro",
};

/** Precio del plan Pro por 30 días, en USD. El cobro real lo fija la base de datos (start_plan_payment). */
export const PRO_PRICE_USD = 15;
export const PRO_DAYS = 30;

/**
 * Plan vigente. Un Pro pagado vence en `expiresAt`; sin fecha (activado por el administrador) no vence.
 */
export function resolvePlan(value: unknown, expiresAt?: string | null, now: Date = new Date()): BusinessPlan {
  if (value !== "pro") return "gratis";
  if (!expiresAt) return "pro";
  const end = Date.parse(expiresAt);
  return Number.isNaN(end) || end > now.getTime() ? "pro" : "gratis";
}

/** Qué incluye cada plan en el panel de métricas. */
export const METRICS_FEATURES: { label: string; plan: BusinessPlan }[] = [
  { label: "Reservas de los últimos 30 días", plan: "gratis" },
  { label: "Reservas de los próximos 7 días", plan: "gratis" },
  { label: "Ingresos estimados y comparación con el mes anterior", plan: "pro" },
  { label: "Tasa de cancelación", plan: "pro" },
  { label: "Clientes únicos y recurrentes", plan: "pro" },
  { label: "Reservas por día, horas pico y días más fuertes", plan: "pro" },
  { label: "Rendimiento por servicio", plan: "pro" },
];
