import { describe, expect, it } from "vitest";
import { buildReminderEmail, formatWhen, maskEmail } from "@/lib/reminders/email";

const payload = {
  name: "María",
  customer: "María González",
  business: "Saavedra Barber",
  service: "Corte clásico",
  zone: "El Cangrejo",
  maps_url: "https://maps.app.goo.gl/abc",
  // 6 de abril de 2027, 4:30 p. m. en Panamá (UTC-5)
  start: "2027-04-06T21:30:00+00:00",
  price: 12,
};

describe("formatWhen", () => {
  it("usa la hora de Panamá", () => {
    const { date, time } = formatWhen(payload.start);
    expect(date).toContain("6 de abril");
    expect(time).toMatch(/^4:30/);
  });

  it("devuelve vacío con una fecha inválida", () => {
    expect(formatWhen("no-es-fecha")).toEqual({ date: "", time: "" });
  });
});

describe("buildReminderEmail", () => {
  it("confirma la reserva al cliente con los datos y el enlace a sus reservas", () => {
    const email = buildReminderEmail("confirm", "customer", payload, "https://bookealo.test");
    expect(email.subject).toBe("Reserva confirmada: Corte clásico en Saavedra Barber");
    expect(email.html).toContain("Tu reserva está confirmada");
    expect(email.html).toContain("https://bookealo.test/mis-reservas");
    expect(email.html).toContain("USD 12");
    expect(email.html).toContain("Cómo llegar");
    expect(email.text).toContain("Servicio: Corte clásico");
  });

  it("avisa al dueño de una reserva nueva y lo lleva a su agenda", () => {
    const email = buildReminderEmail("new_booking", "owner", payload, "https://bookealo.test");
    expect(email.subject).toContain("Reserva nueva: Corte clásico");
    expect(email.html).toContain("María González reservó Corte clásico");
    expect(email.html).toContain("https://bookealo.test/panel");
    expect(email.html).not.toContain("Cómo llegar");
  });

  it("arma los recordatorios de 24 y 2 horas", () => {
    expect(buildReminderEmail("24h", "customer", payload).subject).toBe("Mañana tienes reserva en Saavedra Barber");
    expect(buildReminderEmail("2h", "customer", payload).subject).toBe("Tu reserva en Saavedra Barber es en 2 horas");
  });

  it("avisa la cancelación al cliente y al dueño", () => {
    expect(buildReminderEmail("cancelled", "customer", payload).subject).toBe(
      "Reserva cancelada: Corte clásico en Saavedra Barber",
    );
    expect(buildReminderEmail("cancelled", "owner", payload).html).toContain("Ese horario quedó libre otra vez");
  });

  it("escapa lo que viene de la base y descarta enlaces que no son web", () => {
    const email = buildReminderEmail("confirm", "customer", {
      ...payload,
      business: '<script>alert("x")</script>',
      maps_url: "javascript:alert(1)",
    });
    expect(email.html).not.toContain("<script>");
    expect(email.html).toContain("&lt;script&gt;");
    expect(email.html).not.toContain("javascript:");
  });

  it("no se rompe si faltan datos", () => {
    const email = buildReminderEmail("2h", "customer", {});
    expect(email.subject).toBe("Tu reserva en el negocio es en 2 horas");
  });
});

describe("maskEmail", () => {
  it("oculta casi todo el usuario", () => {
    expect(maskEmail("maria@gmail.com")).toBe("ma•••@gmail.com");
    expect(maskEmail(null)).toBe("Sin correo");
  });
});

describe("puntuación", () => {
  it("no duplica el punto después de p. m.", () => {
    const email = buildReminderEmail("confirm", "customer", {
      name: "Ana",
      business: "Spa",
      service: "Masaje",
      start: "2027-04-06T21:30:00+00:00",
    });
    expect(email.text).not.toContain("m..");
  });
});

describe("puntuación del dueño", () => {
  it("no duplica el punto en la cancelación", () => {
    const email = buildReminderEmail("cancelled", "owner", { customer: "Ana", service: "Masaje", start: "2027-04-06T21:30:00+00:00" });
    expect(email.text).not.toContain("m..");
    expect(email.text).toContain("Ese horario quedó libre otra vez.");
  });

  it("cuando llega como solicitud, le pide al dueño que la responda", () => {
    const email = buildReminderEmail("new_booking", "owner", { ...payload, pending: true }, "https://bookealo.test");
    expect(email.subject).toMatch(/^Solicitud nueva: Corte clásico/);
    expect(email.html).toContain("Tienes una solicitud nueva");
    expect(email.html).toContain("María González quiere reservar Corte clásico");
    expect(email.html).toContain("Responder solicitud");
    expect(email.html).toContain("https://bookealo.test/panel");
  });
});
