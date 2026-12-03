"use client";

import { useRouter } from "next/navigation";
import { createElement, useEffect, useRef, useState } from "react";
import { CheckIcon, LockIcon } from "@/components/ui/Icons";
import { formatUSD } from "@/lib/currency";
import { formatPanamaDate } from "@/lib/dates";
import {
  type BusinessPlan,
  METRICS_FEATURES,
  PRO_DAYS,
  PRO_PRICE_USD,
} from "@/lib/plans";
import type { PaymentProvider, PaymentStatus } from "@/types/database";

export type PlanPayment = {
  orderId: string;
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
  defaultPhone,
  yappyCdn,
  yappyTest,
  cardReady,
  payments,
  message,
}: {
  plan: BusinessPlan;
  expiresAt: string | null;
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
  // El botón de Yappy se guarda en estado para conectar sus eventos cuando aparece.
  const [yappyBtn, setYappyBtn] = useState<YappyButton | null>(null);
  const phoneRef = useRef(phone);
  const orderRef = useRef<string | null>(null);

  useEffect(() => {
    phoneRef.current = phone;
  }, [phone]);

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
    const waitForConfirmation = (orderId: string) => {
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
          setNotice({
            tone: "ok",
            text: "Pago recibido. Tu negocio ya está en el Plan Pro.",
          });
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
          body: JSON.stringify({ phone: phoneRef.current }),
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
      if (orderRef.current) waitForConfirmation(orderRef.current);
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
      const res = await fetch("/api/pagos/tilopay", { method: "POST" });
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

      <div className="grid gap-4 min-[900px]:grid-cols-[1.1fr_1fr]">
        {/* Qué incluye */}
        <section className="rounded-[24px] border border-white/[0.09] bg-[#111113] p-6 min-[900px]:p-8">
          <p className="text-[13px] font-semibold uppercase tracking-[0.06em] text-[#86868b]">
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

        {/* Pagar: dos opciones, nada más */}
        <section
          className="rounded-[24px] border border-white/[0.09] bg-[#111113] p-6 min-[900px]:p-8"
          aria-labelledby="plan-pagar"
        >
          <h2
            id="plan-pagar"
            className="text-[21px] font-semibold tracking-[-0.01em] text-[#f5f5f7]"
          >
            {isPro ? `Sumar ${PRO_DAYS} días` : "Activar Pro"}
          </h2>
          <p className="mt-1 text-[15px] text-[#86868b]">
            Elige cómo pagar {formatUSD(PRO_PRICE_USD)}.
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
                    {p.provider === "yappy" ? "Yappy" : "Tarjeta"} ·{" "}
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
