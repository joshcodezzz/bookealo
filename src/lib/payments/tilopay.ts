/**
 * Tilopay, formulario de pago alojado: la tarjeta se escribe en la página de Tilopay, nunca en Bookealo.
 * Referencia: tilopay.com/developers (OpenAPI v1).
 *
 * Variables de entorno (solo servidor), de Tilopay → Admin → "Tilopay Checkout":
 *   TILOPAY_API_KEY       llave API
 *   TILOPAY_API_USER      usuario API
 *   TILOPAY_API_PASSWORD  contraseña API
 * El modo pruebas o real se cambia en el portal de Tilopay, no aquí.
 */

const BASE = "https://app.tilopay.com/api/v1";

export type TilopayConfig = { key: string; user: string; password: string };

export function getTilopayConfig(): TilopayConfig | null {
  const key = process.env.TILOPAY_API_KEY?.trim();
  const user = process.env.TILOPAY_API_USER?.trim();
  const password = process.env.TILOPAY_API_PASSWORD?.trim();
  return key && user && password ? { key, user, password } : null;
}

async function call<T>(
  path: string,
  body: unknown,
  token?: string,
): Promise<{ status: number; json: T }> {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(token ? { Authorization: `bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json().catch(() => ({}))) as T;
  return { status: res.status, json };
}

async function login(config: TilopayConfig): Promise<string | null> {
  const { json } = await call<{ access_token?: string }>("/login", {
    apiuser: config.user,
    password: config.password,
  });
  return json.access_token ?? null;
}

export type Payer = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  city: string;
};

/** Crea el cobro y devuelve la dirección del formulario de Tilopay al que se envía al dueño. */
export async function createTilopayCheckout(
  config: TilopayConfig,
  input: { orderId: string; amount: number; redirectUrl: string; payer: Payer },
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const token = await login(config);
  if (!token)
    return {
      ok: false,
      error: "El pago con tarjeta no está disponible en este momento.",
    };

  const { payer } = input;
  const { json } = await call<{ url?: string; message?: string }>(
    "/processPayment",
    {
      key: config.key,
      amount: input.amount.toFixed(2),
      currency: "USD",
      orderNumber: input.orderId,
      capture: "1",
      subscription: "0",
      platform: "Bookealo",
      redirect: input.redirectUrl,
      returnData: Buffer.from(input.orderId).toString("base64"),
      hashVersion: "V2",
      billToFirstName: payer.firstName,
      billToLastName: payer.lastName,
      billToEmail: payer.email,
      billToTelephone: payer.phone,
      billToAddress: payer.city,
      billToAddress2: payer.city,
      billToCity: payer.city,
      billToState: "Panamá",
      billToZipPostCode: "0000",
      billToCountry: "PA",
    },
    token,
  );

  if (!json.url)
    return {
      ok: false,
      error: "No pudimos abrir el pago con tarjeta. Intenta de nuevo.",
    };
  return { ok: true, url: json.url };
}

/**
 * Consulta el resultado en Tilopay. Lo que llega en la dirección de retorno no se toma como prueba:
 * solo cuenta lo que responde esta consulta (code = 1 es aprobado).
 */
export async function consultTilopayOrder(
  config: TilopayConfig,
  orderId: string,
): Promise<{
  approved: boolean;
  amount: number | null;
  currency: string | null;
  auth: string | null;
} | null> {
  const token = await login(config);
  if (!token) return null;
  const { json } = await call<Record<string, unknown>>(
    "/consult",
    { key: config.key, orderNumber: orderId },
    token,
  );

  // La respuesta puede venir plana o dentro de un objeto/lista; se toma la primera coincidencia.
  const candidates: Record<string, unknown>[] = [json];
  for (const v of Object.values(json)) {
    if (Array.isArray(v))
      candidates.push(
        ...(v.filter((x) => x && typeof x === "object") as Record<
          string,
          unknown
        >[]),
      );
    else if (v && typeof v === "object")
      candidates.push(v as Record<string, unknown>);
  }
  const hit = candidates.find((c) => c.code !== undefined) ?? null;
  if (!hit) return null;

  const amount = hit.amount !== undefined ? Number(hit.amount) : null;
  return {
    approved: String(hit.code) === "1",
    amount: amount !== null && Number.isFinite(amount) ? amount : null,
    currency: typeof hit.currency === "string" ? hit.currency : null,
    auth:
      typeof hit.auth === "string"
        ? hit.auth
        : hit.auth !== undefined
          ? String(hit.auth)
          : null,
  };
}

/** Separa "María José Pérez" en nombre y apellido para el formulario de Tilopay. */
export function splitName(full: string | null | undefined): {
  firstName: string;
  lastName: string;
} {
  const parts = (full ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: "Cliente", lastName: "Bookealo" };
  if (parts.length === 1) return { firstName: parts[0], lastName: parts[0] };
  return { firstName: parts.slice(0, -1).join(" "), lastName: parts.at(-1)! };
}
