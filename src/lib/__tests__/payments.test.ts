import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { splitName } from "@/lib/payments/tilopay";
import { normalizeYappyPhone, verifyYappyHash, yappyStatusToPayment } from "@/lib/payments/yappy";
import { resolvePlan } from "@/lib/plans";

// Clave de ejemplo con el mismo formato que entrega Yappy: base64 de "<llave>.<resto>"
const SECRET = Buffer.from("llave-de-prueba.otra-parte").toString("base64");
const sign = (orderId: string, status: string, domain: string) =>
  createHmac("sha256", "llave-de-prueba").update(orderId + status + domain).digest("hex");

describe("firma del aviso de Yappy", () => {
  const params = { orderId: "BKA1B2C3D4E5F6G", status: "E", domain: "https://bookealo.pa" };

  it("acepta un aviso firmado con la clave del comercio", () => {
    expect(verifyYappyHash(SECRET, { ...params, hash: sign(params.orderId, params.status, params.domain) })).toBe(true);
  });

  it("rechaza un aviso con el estado cambiado o firmado con otra clave", () => {
    const hash = sign(params.orderId, "R", params.domain);
    expect(verifyYappyHash(SECRET, { ...params, hash })).toBe(false);
    const otra = createHmac("sha256", "otra").update(params.orderId + params.status + params.domain).digest("hex");
    expect(verifyYappyHash(SECRET, { ...params, hash: otra })).toBe(false);
    expect(verifyYappyHash(SECRET, { ...params, hash: "abc" })).toBe(false);
  });

  it("traduce los estados de Yappy", () => {
    expect(yappyStatusToPayment("E")).toBe("paid");
    expect(yappyStatusToPayment("R")).toBe("failed");
    expect(yappyStatusToPayment("C")).toBe("cancelled");
    expect(yappyStatusToPayment("X")).toBe("expired");
    expect(yappyStatusToPayment("Z")).toBeNull();
  });
});

describe("número de Yappy", () => {
  it("acepta celulares panameños con o sin prefijo y guiones", () => {
    expect(normalizeYappyPhone("6123-4567")).toBe("61234567");
    expect(normalizeYappyPhone("+507 6123 4567")).toBe("61234567");
  });
  it("rechaza fijos y números incompletos", () => {
    expect(normalizeYappyPhone("2123-4567")).toBeNull();
    expect(normalizeYappyPhone("6123")).toBeNull();
  });
});

describe("plan vigente", () => {
  const now = new Date("2026-12-07T12:00:00Z");
  it("un Pro pagado vale hasta su vencimiento", () => {
    expect(resolvePlan("pro", "2026-12-20T00:00:00Z", now)).toBe("pro");
    expect(resolvePlan("pro", "2026-12-01T00:00:00Z", now)).toBe("gratis");
  });
  it("un Pro sin fecha (activado por el administrador) no vence", () => {
    expect(resolvePlan("pro", null, now)).toBe("pro");
    expect(resolvePlan("gratis", "2027-01-01T00:00:00Z", now)).toBe("gratis");
  });
});

describe("nombre para el formulario de tarjeta", () => {
  it("separa nombre y apellido", () => {
    expect(splitName("María José Pérez")).toEqual({ firstName: "María José", lastName: "Pérez" });
    expect(splitName("Ana")).toEqual({ firstName: "Ana", lastName: "Ana" });
    expect(splitName(null)).toEqual({ firstName: "Cliente", lastName: "Bookealo" });
  });
});
