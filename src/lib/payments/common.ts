import type { NextRequest } from "next/server";
import type { PaymentPurpose } from "@/types/database";

/** Dirección pública del sitio para los avisos y retornos de los proveedores. */
export function publicOrigin(request: NextRequest): string {
  const fromEnv = process.env.APP_URL?.trim().replace(/\/+$/, "");
  return fromEnv || request.nextUrl.origin;
}

/** Los mensajes de la base de datos ya vienen en español; los técnicos se cambian por uno genérico. */
export function friendlyDbError(
  message: string | undefined,
  fallback: string,
): string {
  if (
    !message ||
    /permission|function|schema|relation|violates|syntax/i.test(message)
  )
    return fallback;
  return message;
}

/** Qué se compra. Cualquier otro valor cae en el Plan Pro; el precio siempre lo fija la base. */
export function parsePurpose(value: unknown): PaymentPurpose {
  return value === "featured" ? "featured" : "plan_pro";
}
