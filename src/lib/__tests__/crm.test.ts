import { describe, expect, it } from "vitest";
import { buildCustomers, phoneDigits, whatsappUrl } from "@/lib/crm";
import type { OwnerBookingWithDetails } from "@/lib/owner";

const NOW = new Date("2026-12-07T15:00:00Z");
const DAY = 86_400_000;
let n = 0;

function booking(over: Partial<OwnerBookingWithDetails> & { daysFromNow: number }): OwnerBookingWithDetails {
  const start = new Date(NOW.getTime() + over.daysFromNow * DAY);
  n += 1;
  return {
    id: `b${n}`,
    service_id: "s1",
    serviceName: "Corte",
    start_time: start.toISOString(),
    end_time: new Date(start.getTime() + 3_600_000).toISOString(),
    status: "confirmed",
    total_price: 15,
    customer_id: null,
    contactName: "Cliente",
    contactPhone: null,
    source: "bookealo",
    isManual: false,
    isBlocked: false,
    bucket: "history",
    ...over,
  };
}

describe("teléfonos", () => {
  it("quita el prefijo 507 y los signos", () => {
    expect(phoneDigits("+507 6123-4567")).toBe("61234567");
    expect(phoneDigits("6123-4567")).toBe("61234567");
    expect(phoneDigits("123")).toBeNull();
  });

  it("arma el enlace de WhatsApp con el código de Panamá", () => {
    expect(whatsappUrl("6123-4567")).toBe("https://wa.me/50761234567");
    expect(whatsappUrl(null)).toBeNull();
  });
});

describe("buildCustomers", () => {
  it("une a la misma persona aunque haya reservado con cuenta y como invitada", () => {
    const customers = buildCustomers(
      [
        booking({ daysFromNow: -20, customer_id: "u1", contactName: "Ana", contactPhone: "6123-4567" }),
        booking({ daysFromNow: -5, contactName: "Ana R.", contactPhone: "+507 61234567" }),
      ],
      new Map(),
      NOW,
    );
    expect(customers).toHaveLength(1);
    expect(customers[0].key).toBe("u:u1");
    expect(customers[0].visits).toBe(2);
  });

  it("solo cuenta como visita lo confirmado que ya pasó, y suma lo gastado", () => {
    const [c] = buildCustomers(
      [
        booking({ daysFromNow: -10, contactPhone: "60000001", total_price: 20 }),
        booking({ daysFromNow: -3, contactPhone: "60000001", status: "cancelled" }),
        booking({ daysFromNow: 2, contactPhone: "60000001", status: "pending" }),
      ],
      new Map(),
      NOW,
    );
    expect(c.visits).toBe(1);
    expect(c.cancelled).toBe(1);
    expect(c.upcoming).toBe(1);
    expect(c.totalSpent).toBe(20);
    expect(c.nextBooking?.status).toBe("pending");
  });

  it("marca frecuentes, nuevos y los que no han vuelto", () => {
    const customers = buildCustomers(
      [
        booking({ daysFromNow: -30, contactPhone: "61111111", contactName: "Frecuente" }),
        booking({ daysFromNow: -20, contactPhone: "61111111", contactName: "Frecuente" }),
        booking({ daysFromNow: -10, contactPhone: "61111111", contactName: "Frecuente" }),
        booking({ daysFromNow: -2, contactPhone: "62222222", contactName: "Nuevo" }),
        booking({ daysFromNow: -80, contactPhone: "63333333", contactName: "Perdido" }),
      ],
      new Map(),
      NOW,
    );
    const byName = Object.fromEntries(customers.map((c) => [c.name, c.segments]));
    expect(byName.Frecuente).toContain("frecuente");
    expect(byName.Nuevo).toContain("nuevo");
    expect(byName.Perdido).toContain("inactivo");
  });

  it("ignora los bloqueos y adjunta la nota guardada", () => {
    const customers = buildCustomers(
      [
        booking({ daysFromNow: -1, isBlocked: true, status: "blocked", contactName: null }),
        booking({ daysFromNow: -1, contactPhone: "64444444", contactName: "Luis", source: "manual" }),
      ],
      new Map([["t:64444444", "Prefiere la mañana"]]),
      NOW,
    );
    expect(customers).toHaveLength(1);
    expect(customers[0].note).toBe("Prefiere la mañana");
    expect(customers[0].firstSource).toBe("manual");
  });
});
