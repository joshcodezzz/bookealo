/**
 * Paso de pago de DEMOSTRACIÓN después de reservar.
 *
 * Mientras el sitio no esté lanzado, la reserva termina ofreciendo ver cómo será el pago.
 * No cobra, no guarda y no envía datos de tarjeta: solo usa tarjetas de muestra.
 * ANTES DE LANZAR: poner esto en false, o reemplazarlo por un procesador real.
 */
export const PAYMENT_DEMO_ENABLED = true;

/** Enlace a la demostración con el resumen de la reserva recién hecha. */
export function paymentDemoHref(input: { amount: number; service: string; business: string; when: string }): string {
  const params = new URLSearchParams({
    monto: String(input.amount),
    servicio: input.service.slice(0, 80),
    negocio: input.business.slice(0, 80),
    cuando: input.when.slice(0, 80),
  });
  return `/pago-demo?${params.toString()}`;
}
