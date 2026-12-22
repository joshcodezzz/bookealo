import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LiquidCheckout } from "@/components/ui/liquid-glass-checkout";
import { formatUSD } from "@/lib/currency";
import { PAYMENT_DEMO_ENABLED } from "@/lib/payment-demo";

export const metadata: Metadata = {
  title: "Demostración de pago",
  robots: { index: false, follow: false },
};

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 80) ?? "";
}

/**
 * Vista previa del pago. No está conectada a ningún procesador:
 * no cobra, no guarda y no envía los datos que se escriban.
 * Si llega con el resumen de una reserva, se muestra como el paso siguiente a reservar
 * y solo permite elegir tarjetas de muestra, para que nadie escriba una tarjeta real.
 */
export default async function PagoDemoPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!PAYMENT_DEMO_ENABLED) notFound();
  const params = await searchParams;
  const amountRaw = Number(first(params.monto));
  const fromBooking = Number.isFinite(amountRaw) && amountRaw > 0 && amountRaw <= 100_000;
  const service = first(params.servicio);
  const business = first(params.negocio);
  const when = first(params.cuando);

  return (
    <div className="flex flex-col items-center gap-8 pb-10">
      <div className="max-w-[560px] text-center">
        <p className="mb-2 inline-block rounded-full border border-[#ff9f0a]/50 px-3 py-1 text-[12px] font-semibold text-[#ff9f0a]">
          Demostración · no se cobra nada
        </p>
        <h1 className="text-[32px] font-semibold leading-[1.1] tracking-[-0.01em] text-[#f5f5f7] min-[900px]:text-[40px]">
          {fromBooking ? "Tu reserva ya fue enviada" : "Así se verá el pago en Bookealo"}
        </h1>
        <p className="mt-3 text-[17px] leading-[1.47] text-[#86868b]">
          {fromBooking
            ? "Este paso muestra cómo será pagar en Bookealo. Todavía no está activo: tu reserva se paga en el local y aquí no se cobra ni se guarda nada."
            : "Esta página todavía no cobra ni guarda nada. No escribas una tarjeta real: para probarla usa el número 4242 4242 4242 4242, cualquier fecha futura y cualquier CVC."}
        </p>
      </div>

      {fromBooking && (service || business || when) && (
        <dl className="w-full max-w-[420px] divide-y divide-white/[0.08] rounded-[18px] border border-white/[0.08] bg-[#111113] px-5 text-[15px]">
          {business && (
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-[#86868b]">Negocio</dt>
              <dd className="text-right font-medium text-[#f5f5f7]">{business}</dd>
            </div>
          )}
          {service && (
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-[#86868b]">Servicio</dt>
              <dd className="text-right font-medium text-[#f5f5f7]">{service}</dd>
            </div>
          )}
          {when && (
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-[#86868b]">Cuándo</dt>
              <dd className="text-right font-medium text-[#f5f5f7]">{when}</dd>
            </div>
          )}
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-[#86868b]">Total</dt>
            <dd className="text-right font-semibold text-[#f5f5f7] tabular-nums">{formatUSD(amountRaw)}</dd>
          </div>
        </dl>
      )}

      <LiquidCheckout
        amount={fromBooking ? amountRaw : 20}
        currency="USD"
        locale="es-PA"
        merchant="Bookealo"
        tone="dark"
        // Tras una reserva solo se ofrecen tarjetas de muestra: no hay dónde escribir una real.
        layout={fromBooking ? "wallet" : "auto"}
        note={fromBooking ? "Tarjetas de muestra · no se realiza ningún cobro" : undefined}
      />

      {fromBooking && (
        <Link href="/" className="bk-link text-[17px]">
          Volver al inicio
        </Link>
      )}
    </div>
  );
}
