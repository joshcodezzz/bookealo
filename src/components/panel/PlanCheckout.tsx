"use client";

import { useRouter } from "next/navigation";
import { createElement, useEffect, useRef, useState } from "react";
import { CheckIcon, LockIcon } from "@/components/ui/Icons";
import { formatUSD } from "@/lib/currency";
import { formatPanamaDate } from "@/lib/dates";
import { FEATURED_DAYS, FEATURED_PRICE_USD } from "@/lib/featured";
import {
  type BusinessPlan,
  METRICS_FEATURES,
  PRO_DAYS,
  PRO_PRICE_USD,
} from "@/lib/plans";
import type { PaymentProvider, PaymentPurpose, PaymentStatus } from "@/types/database";

export type PlanPayment = {
  orderId: string;
  purpose: PaymentPurpose;
  provider: PaymentProvider;
  amount: number;
  status: PaymentStatus;
  createdAt: string;
  paidAt: string | null;
};

const STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: "En proceso",
  paid: "Pagado",
  failed: "No se completó",
  cancelled: "Cancelado",
  expired: "Expiró",
};

/** Qué gana el negocio con Destacado: cada punto describe dónde aparece de verdad. */
const FEATURED_POINTS = [
  "Primer lugar en tu categoría y en las búsquedas que coinciden contigo",
  "Primera tarjeta en «Disponible hoy» cuando tienes turnos libres",
  "Sugerido en las páginas de negocios parecidos",
  "Etiqueta «Destacado» discreta: transparente para tus clientes",
];

const PRODUCTS: Record<PaymentPurpose, { name: string; price: number; days: number }> = {
  plan_pro: { name: "Plan Pro", price: PRO_PRICE_USD, days: PRO_DAYS },
  featured: { name: "Destacado", price: FEATURED_PRICE_USD, days: FEATURED_DAYS },
};

const PAID_TEXT: Record<PaymentPurpose, string> = {
  plan_pro: "Pago recibido. Tu negocio ya está en el Plan Pro.",
  featured: "Pago recibido. Tu negocio ya aparece como Destacado.",
};

const PRO_EXTRAS = [
  "Lista de clientes con historial y notas",
  "Todo lo del Plan Gratis",
];

type Notice = { tone: "ok" | "error" | "info"; text: string } | null;

/** Elemento <btn-yappy> que entrega el CDN de Yappy. */
type YappyButton = HTMLElement & {
  eventPayment?: (p: {
    transactionId: string;
    documentName: string;
    token: string;
  }) => void;
  isButtonLoading?: boolean;
};

export function PlanCheckout({
  plan,
  expiresAt,
  featuredUntil,
  initialProduct,
  defaultPhone,
  yappyCdn,
  yappyTest,
  cardReady,
  payments,
  message,
}: {
  plan: BusinessPlan;
  expiresAt: string | null;
  /** Hasta cuándo está destacado; null si no lo está */
  featuredUntil: string | null;
  /** Producto elegido al entrar (p. ej. desde un enlace «Destacar mi negocio») */
  initialProduct?: PaymentPurpose;
  defaultPhone: string;
  /** Script del botón de Yappy; null si Yappy todavía no está configurado */
  yappyCdn: string | null;
  yappyTest: boolean;
  cardReady: boolean;
  payments: PlanPayment[];
  message: Notice;
}) {
  const router = useRouter();
  const [phone, setPhone] = useState(defaultPhone.replace(/\D/g, "").slice(-8));
  const [notice, setNotice] = useState<Notice>(message);
  const [cardLoading, setCardLoading] = useState(false);
  const [product, setProduct] = useState<PaymentPurpose>(
    initialProduct ?? (plan === "pro" ? "featured" : "plan_pro"),
  );
  const productRef = useRef(product);
  // El botón de Yappy se guarda en estado para conectar sus eventos cuando aparece.
  const [yappyBtn, setYappyBtn] = useState<YappyButton | null>(null);
  const phoneRef = useRef(phone);
  const orderRef = useRef<string | null>(null);
  const purposeRef = useRef<PaymentPurpose>("plan_pro");

  useEffect(() => {
    phoneRef.current = phone;
  }, [phone]);

  useEffect(() => {
    productRef.current = product;
  }, [product]);

  // Carga el botón oficial de Yappy una sola vez y conecta sus eventos.
  useEffect(() => {
    if (!yappyCdn) return;
    if (!document.querySelector(`script[src="${yappyCdn}"]`)) {
      const script = document.createElement("script");
      script.type = "module";
      script.src = yappyCdn;
      document.head.appendChild(script);
    }
    const btn = yappyBtn;
    if (!btn) return;

    let polling: number | undefined;
    const waitForConfirmation = (orderId: string, purpose: PaymentPurpose) => {
      let tries = 0;
      window.clearInterval(polling);
      polling = window.setInterval(async () => {
        tries += 1;
        const res = await fetch(`/api/pagos/estado?order=${orderId}`, {
          cache: "no-store",
        }).catch(() => null);
        const status = (await res?.json().catch(() => null))?.status as
          PaymentStatus | undefined;
        if (status === "paid") {
          window.clearInterval(polling);
          setNotice({ tone: "ok", text: PAID_TEXT[purpose] });
          router.refresh();
        } else if (status && status !== "pending") {
          window.clearInterval(polling);
          setNotice({
            tone: "error",
            text: "El pago no se completó. No se te cobró nada.",
          });
        } else if (tries >= 45) {
          window.clearInterval(polling);
          setNotice({
            tone: "info",
            text: "Seguimos esperando la confirmación de Yappy. Recarga en un minuto.",
          });
        }
      }, 2000);
    };

    const onClick = async () => {
      setNotice(null);
      btn.isButtonLoading = true;
      try {
        const res = await fetch("/api/pagos/yappy", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone: phoneRef.current, purpose: productRef.current }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setNotice({
            tone: "error",
            text: data.error ?? "No pudimos iniciar el pago con Yappy.",
          });
          return;
        }
        orderRef.current = data.orderId;
        purposeRef.current = productRef.current;
        btn.eventPayment?.({
          transactionId: data.transactionId,
          documentName: data.documentName,
          token: data.token,
        });
        setNotice({
          tone: "info",
          text: "Abre Yappy en tu celular y confirma el pago. Tienes 5 minutos.",
        });
      } catch {
        setNotice({
          tone: "error",
          text: "No hay conexión. Intenta de nuevo.",
        });
      } finally {
        btn.isButtonLoading = false;
      }
    };
    const onSuccess = () => {
      setNotice({ tone: "info", text: "Confirmando tu pago…" });
      if (orderRef.current) waitForConfirmation(orderRef.current, purposeRef.current);
    };
    const onError = () => {
      setNotice({
        tone: "error",
        text: "El pago con Yappy no se completó. No se te cobró nada.",
      });
    };

    btn.addEventListener("eventClick", onClick);
    btn.addEventListener("eventSuccess", onSuccess);
    btn.addEventListener("eventError", onError);
    return () => {
      window.clearInterval(polling);
      btn.removeEventListener("eventClick", onClick);
      btn.removeEventListener("eventSuccess", onSuccess);
      btn.removeEventListener("eventError", onError);
    };
  }, [yappyCdn, yappyBtn, router]);

  const payWithCard = async () => {
    setNotice(null);
    setCardLoading(true);
    try {
      const res = await fetch("/api/pagos/tilopay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purpose: product }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || typeof data.url !== "string") {
        setNotice({
          tone: "error",
          text: data.error ?? "No pudimos abrir el pago con tarjeta.",
        });
        setCardLoading(false);
        return;
      }
      window.location.href = data.url;
    } catch {
      setNotice({ tone: "error", text: "No hay conexión. Intenta de nuevo." });
      setCardLoading(false);
    }
  };

  const isPro = plan === "pro";
  const isFeatured = Boolean(featuredUntil);
  const selected = PRODUCTS[product];
  const phoneOk = /^6\d{7}$/.test(phone);
  const proFeatures = [
    ...METRICS_FEATURES.filter((f) => f.plan === "pro").map((f) => f.label),
    ...PRO_EXTRAS,
  ];

  return (
    <div className="space-y-6">
      {notice && (
        <p
          role="status"
          className={`rounded-[16px] border px-4 py-3.5 text-[15px] ${
            notice.tone === "ok"
              ? "border-[#34c470]/40 text-[#34c470]"
              : notice.tone === "error"
                ? "border-[#ff6961]/40 text-[#ff6961]"
                : "border-[#2997ff]/40 text-[#2997ff]"
          }`}
        >
          {notice.text}
        </p>
      )}

      {/* Qué activar: dos productos, nada más */}
      <div role="radiogroup" aria-label="Qué quieres activar" className="grid grid-cols-2 gap-3">
        {(Object.keys(PRODUCTS) as PaymentPurpose[]).map((key) => {
          const item = PRODUCTS[key];
          const active = product === key;
          const status =
            key === "plan_pro" ? (isPro ? "Activo" : null) : isFeatured ? "Activo" : null;
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setProduct(key)}
              className={`bk-tx flex min-h-[72px] cursor-pointer flex-col items-start justify-center rounded-[18px] border px-4 py-3 text-left min-[900px]:px-5 ${
                active ? "border-[#2997ff] bg-[#111113]" : "border-white/[0.09] bg-transparent hover:border-white/25"
              }`}
            >
              <span className="flex w-full items-center justify-between gap-2">
                <span className="text-[15px] font-semibold text-[#f5f5f7] min-[900px]:text-[17px]">{item.name}</span>
                {status && <span className="text-[12px] font-medium text-[#34c470]">{status}</span>}
              </span>
              <span className="mt-0.5 text-[13px] text-[#86868b] tabular-nums min-[900px]:text-[14px]">
                {formatUSD(item.price)} por {item.days} días
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 min-[900px]:grid-cols-[1.1fr_1fr]">
        {/* Qué incluye */}
        {product === "featured" ? (
          <section className="rounded-[24px] border border-white/[0.09] bg-[#111113] p-6 min-[900px]:p-8">
            <p className="text-[13px] font-medium text-[#86868b]">{isFeatured ? "Tu negocio está destacado" : "Destacado"}</p>
            <h2 className="mt-2 text-[32px] font-semibold leading-[1.1] tracking-[-0.02em] text-[#f5f5f7]">
              {isFeatured ? "Primero en la fila" : formatUSD(FEATURED_PRICE_USD)}
              {!isFeatured && (
                <span className="text-[17px] font-normal text-[#86868b]"> por {FEATURED_DAYS} días</span>
              )}
            </h2>
            <p className="mt-2 text-[15px] text-[#86868b]">
              {isFeatured && featuredUntil
                ? `Vigente hasta el ${formatPanamaDate(featuredUntil)}. Si pagas otra vez, se suman ${FEATURED_DAYS} días.`
                : "Aparece primero justo donde tus clientes ya están eligiendo. Sin contratos ni renovación automática."}
            </p>
            <ul className="mt-6 space-y-3">
              {FEATURED_POINTS.map((label) => (
                <li key={label} className="flex items-start gap-3 text-[15px] text-[#f5f5f7]">
                  <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#34c470]" />
                  {label}
                </li>
              ))}
            </ul>
            <p className="mt-6 text-[13px] leading-[1.45] text-[#86868b]">
              Solo apareces donde coincides con lo que se busca, y como máximo un destacado por cada seis resultados. Así
              la etiqueta sigue valiendo algo.
            </p>
          </section>
        ) : (
        <section className="rounded-[24px] border border-white/[0.09] bg-[#111113] p-6 min-[900px]:p-8">
          <p className="text-[13px] font-medium text-[#86868b]">
            {isPro ? "Tu plan actual" : "Plan Pro"}
          </p>
          <h2 className="mt-2 text-[32px] font-semibold leading-[1.1] tracking-[-0.02em] text-[#f5f5f7]">
            {isPro ? "Estás en Pro" : `${formatUSD(PRO_PRICE_USD)}`}
            {!isPro && (
              <span className="text-[17px] font-normal text-[#86868b]">
                {" "}
                por {PRO_DAYS} días
              </span>
            )}
          </h2>
          <p className="mt-2 text-[15px] text-[#86868b]">
            {isPro
              ? expiresAt
                ? `Vigente hasta el ${formatPanamaDate(expiresAt)}. Si pagas otra vez, se suman ${PRO_DAYS} días.`
                : "Activado por el equipo de Bookealo, sin vencimiento."
              : "Sin contratos ni renovación automática: pagas solo cuando quieras más días."}
          </p>
          <ul className="mt-6 space-y-3">
            {proFeatures.map((label) => (
              <li
                key={label}
                className="flex items-start gap-3 text-[15px] text-[#f5f5f7]"
              >
                <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#34c470]" />
                {label}
              </li>
            ))}
          </ul>
        </section>
        )}

        {/* Pagar: dos opciones, nada más */}
        <section
          className="rounded-[24px] border border-white/[0.09] bg-[#111113] p-6 min-[900px]:p-8"
          aria-labelledby="plan-pagar"
        >
          <h2
            id="plan-pagar"
            className="text-[21px] font-semibold tracking-[-0.01em] text-[#f5f5f7]"
          >
            {product === "featured"
              ? isFeatured
                ? `Sumar ${FEATURED_DAYS} días de Destacado`
                : "Destacar mi negocio"
              : isPro
                ? `Sumar ${PRO_DAYS} días`
                : "Activar Pro"}
          </h2>
          <p className="mt-1 text-[15px] text-[#86868b]">
            Elige cómo pagar {formatUSD(selected.price)}.
          </p>

          {/* 1. Yappy */}
          <div className="mt-6">
            <label
              htmlFor="yappy-phone"
              className="block text-[13px] font-medium text-[#f5f5f7]/80"
            >
              Tu número de Yappy
            </label>
            <input
              id="yappy-phone"
              inputMode="numeric"
              autoComplete="tel-national"
              value={phone}
              onChange={(e) =>
                setPhone(e.target.value.replace(/\D/g, "").slice(0, 8))
              }
              placeholder="6000-0000"
              disabled={!yappyCdn}
              aria-invalid={phone.length > 0 && !phoneOk}
              className="mt-2 h-12 w-full rounded-[14px] border border-white/[0.09] bg-[#1a1a1c] px-4 text-[16px] text-[#f5f5f7] tabular-nums placeholder-[#86868b] outline-none transition duration-300 focus:border-white/25 focus:bg-[#222225] disabled:opacity-45"
            />
            <div
              className={`mt-3 min-h-11 ${yappyCdn && phoneOk ? "" : "pointer-events-none opacity-40"}`}
            >
              {yappyCdn ? (
                createElement("btn-yappy", {
                  ref: setYappyBtn,
                  theme: "blue",
                  rounded: "true",
                })
              ) : (
                <span className="flex h-11 items-center justify-center rounded-full border border-white/10 text-[15px] text-[#86868b]">
                  Pagar con Yappy · muy pronto
                </span>
              )}
            </div>
            {yappyCdn && yappyTest && (
              <p className="mt-2 text-[12px] text-[#ff9f0a]">
                Modo de prueba de Yappy: no se cobra dinero real.
              </p>
            )}
          </div>

          <div className="my-6 flex items-center gap-3 text-[13px] text-[#86868b]">
            <span className="h-px flex-1 bg-white/10" />o
            <span className="h-px flex-1 bg-white/10" />
          </div>

          {/* 2. Tarjeta */}
          <button
            type="button"
            onClick={payWithCard}
            disabled={!cardReady || cardLoading}
            className="bk-tx inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-white/10 bg-[#1a1a1c] text-[16px] font-medium text-[#f5f5f7] hover:bg-[#222225] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {cardLoading
              ? "Abriendo pago seguro…"
              : cardReady
                ? "Pagar con tarjeta"
                : "Pagar con tarjeta · muy pronto"}
          </button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-[12px] text-[#86868b]">
            <LockIcon className="h-3.5 w-3.5" />
            La tarjeta se escribe en la página segura de Tilopay; Bookealo nunca
            la ve.
          </p>
        </section>
      </div>

      {payments.length > 0 && (
        <section aria-labelledby="plan-pagos">
          <h2
            id="plan-pagos"
            className="mb-3 text-[17px] font-semibold text-[#f5f5f7]"
          >
            Tus pagos
          </h2>
          <ul className="overflow-hidden rounded-[18px] border border-white/[0.09] bg-[#111113]">
            {payments.map((p, i) => (
              <li
                key={p.orderId}
                className={`flex items-center justify-between gap-4 px-5 py-3.5 text-[14px] ${i > 0 ? "border-t border-white/[0.08]" : ""}`}
              >
                <span className="min-w-0">
                  <span className="block text-[#f5f5f7]">
                    {PRODUCTS[p.purpose]?.name ?? "Plan Pro"} · {p.provider === "yappy" ? "Yappy" : "Tarjeta"} ·{" "}
                    {formatPanamaDate(p.paidAt ?? p.createdAt)}
                  </span>
                  <span className="block text-[12px] text-[#86868b] tabular-nums">
                    Orden {p.orderId}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-[#f5f5f7] tabular-nums">
                    {formatUSD(p.amount)}
                  </span>
                  <span
                    className={`block text-[12px] ${
                      p.status === "paid"
                        ? "text-[#34c470]"
                        : p.status === "pending"
                          ? "text-[#ff9f0a]"
                          : "text-[#86868b]"
                    }`}
                  >
                    {STATUS_LABEL[p.status]}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
