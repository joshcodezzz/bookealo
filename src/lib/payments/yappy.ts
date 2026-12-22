import { createHmac, timingSafeEqual } from "node:crypto";
import type { PaymentStatus } from "@/types/database";

/**
 * Botón de Pago Yappy (Banco General), integración por API.
 * Documentación: yappy.com.pa/comercial/desarrolladores/boton-de-pago-yappy-nueva-integracion
 *
 * Variables de entorno (solo servidor):
 *   YAPPY_MERCHANT_ID   ID del comercio (Yappy Comercial → Botón de pago)
 *   YAPPY_SECRET_KEY    clave secreta del botón
 *   YAPPY_DOMAIN        dominio exactamente como quedó registrado en el botón (p. ej. https://bookealo.pa)
 *   YAPPY_ENV           "produccion" para cobrar de verdad; cualquier otro valor usa el ambiente de pruebas
 */

const HOSTS = {
  produccion: {
    api: "https://apipagosbg.bgeneral.cloud",
    cdn: "https://bt-cdn.yappy.cloud/v1/cdn/web-component-btn-yappy.js",
  },
  pruebas: {
    api: "https://api-comecom-uat.yappycloud.com",
    cdn: "https://bt-cdn-uat.yappycloud.com/v1/cdn/web-component-btn-yappy.js",
  },
} as const;

export type YappyConfig = {
  merchantId: string;
  secretKey: string;
  domain: string;
  api: string;
  cdn: string;
  live: boolean;
};

export function getYappyConfig(): YappyConfig | null {
  const merchantId = process.env.YAPPY_MERCHANT_ID?.trim();
  const secretKey = process.env.YAPPY_SECRET_KEY?.trim();
  const domain = process.env.YAPPY_DOMAIN?.trim();
  if (!merchantId || !secretKey || !domain) return null;
  const live = process.env.YAPPY_ENV === "produccion";
  return {
    merchantId,
    secretKey,
    domain,
    live,
    ...HOSTS[live ? "produccion" : "pruebas"],
  };
}

/** Script público del botón, según el ambiente. */
export function yappyCdnUrl(): string | null {
  return getYappyConfig()?.cdn ?? null;
}

/** Número de Yappy: celular panameño de 8 dígitos que empieza por 6, sin prefijo. */
export function normalizeYappyPhone(raw: string): string | null {
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("507"))
    digits = digits.slice(3);
  return /^6\d{7}$/.test(digits) ? digits : null;
}

const money = (n: number) => n.toFixed(2);

type YappyEnvelope<T> = {
  status?: { code?: string; description?: string };
  body?: T;
};

async function postJson<T>(
  url: string,
  body: unknown,
  headers: Record<string, string> = {},
): Promise<YappyEnvelope<T>> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json().catch(() => ({}))) as YappyEnvelope<T>;
  if (!res.ok && !json.status) throw new Error(`Yappy respondió ${res.status}`);
  return json;
}

const YAPPY_ERRORS: Record<string, string> = {
  E005: "Ese número no está registrado en Yappy.",
  E007: "Esa orden ya existe. Intenta de nuevo.",
  E010: "El monto no es válido.",
};

/**
 * Valida el comercio y crea la orden. Devuelve lo que el botón necesita para mostrar el cobro en el celular.
 */
export async function createYappyOrder(
  config: YappyConfig,
  input: { orderId: string; amount: number; phone: string; ipnUrl: string },
): Promise<
  | { ok: true; transactionId: string; token: string; documentName: string }
  | { ok: false; error: string }
> {
  const session = await postJson<{ token?: string; epochTime?: number }>(
    `${config.api}/payments/validate/merchant`,
    {
      merchantId: config.merchantId,
      urlDomain: config.domain,
    },
  );
  const sessionToken = session.body?.token;
  if (!sessionToken)
    return {
      ok: false,
      error:
        "Yappy no está disponible en este momento. Intenta en unos minutos.",
    };

  const order = await postJson<{
    transactionId?: string;
    token?: string;
    documentName?: string;
  }>(
    `${config.api}/payments/payment-wc`,
    {
      merchantId: config.merchantId,
      orderId: input.orderId,
      domain: config.domain,
      // Yappy pide la fecha del pago en "epoch"; se reutiliza la que devolvió al validar el comercio.
      paymentDate: session.body?.epochTime ?? Math.floor(Date.now() / 1000),
      aliasYappy: input.phone,
      ipnUrl: input.ipnUrl,
      discount: "0.00",
      taxes: "0.00",
      subtotal: money(input.amount),
      total: money(input.amount),
    },
    { Authorization: sessionToken },
  );

  const body = order.body;
  if (!body?.transactionId || !body.token || !body.documentName) {
    const code = order.status?.code ?? "";
    return {
      ok: false,
      error:
        YAPPY_ERRORS[code] ??
        "No pudimos crear el cobro en Yappy. Intenta de nuevo.",
    };
  }
  return {
    ok: true,
    transactionId: body.transactionId,
    token: body.token,
    documentName: body.documentName,
  };
}

/**
 * Comprueba que el aviso (IPN) viene de Yappy: HMAC-SHA256 de orderId + status + domain,
 * con la primera parte (antes del punto) de la clave secreta decodificada en base64.
 */
export function verifyYappyHash(
  secretKey: string,
  p: { orderId: string; status: string; domain: string; hash: string },
): boolean {
  let key: string;
  try {
    key = Buffer.from(secretKey, "base64").toString("utf8").split(".")[0];
  } catch {
    return false;
  }
  if (!key) return false;
  const expected = createHmac("sha256", key)
    .update(p.orderId + p.status + p.domain)
    .digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(p.hash.toLowerCase());
  return a.length === b.length && timingSafeEqual(a, b);
}

/** E = pagado, R = no lo confirmó a tiempo, C = lo canceló, X = expiró sin empezar. */
export function yappyStatusToPayment(
  status: string,
): Exclude<PaymentStatus, "pending"> | null {
  switch (status) {
    case "E":
      return "paid";
    case "R":
      return "failed";
    case "C":
      return "cancelled";
    case "X":
      return "expired";
    default:
      return null;
  }
}
