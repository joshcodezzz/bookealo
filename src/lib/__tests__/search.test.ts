import { describe, expect, it } from "vitest";
import { DEMO } from "./fixtures/demo-catalog";
import { chipsFor, needsHelp, search, understand, withReading } from "@/lib/search/engine";
import { buildOptions, buildPrompt, parseReading, withoutPersonalData } from "@/lib/search/reading";
import { epochOf, type Moment } from "@/lib/when";

// Lunes 21 de diciembre de 2026, 10:00 a. m. en Panamá.
const NOW: Moment = { date: "2026-12-21", minute: 600 };
const NOW_S = epochOf(NOW.date, NOW.minute);

function run(query: string, busy = new Map<string, [number, number][]>()) {
  const intent = understand(query, DEMO, NOW);
  const result = search(intent, DEMO, busy, NOW_S, NOW);
  return { intent, ...result, top: result.hits[0] };
}

type Want = {
  /** Servicio (o prefijo del negocio) que tiene que salir primero */
  top?: string;
  day?: string | string[];
  from?: number;
  to?: number;
  zone?: string;
  max?: number;
  /** Fecha y minuto del primer turno que se ofrece */
  slot?: [string, number];
};

/**
 * El banco de pruebas del buscador: frases como las escribe la gente en Panamá (sin tildes, con
 * faltas, con la hora a medias) y lo que tiene que salir de primero.
 */
const BENCH: [query: string, want: Want][] = [
  // Necesidades dichas como problema
  ["el aire no enfría", { top: "hogar-2" }],
  ["se me dañó el aire acondicionado, urgente", { top: "hogar-2" }],
  ["mantenimiento de aire mañana a las 9", { top: "hogar-2", day: "2026-12-22", from: 540, slot: ["2026-12-22", 540] }],
  ["tengo una fuga en el baño", { top: "hogar-1/1" }],
  ["la pluma del fregador gotea", { top: "hogar-1/1" }],
  ["inodoro tapado hoy", { top: "hogar-1/1", day: "2026-12-21" }],
  ["se me fue la luz en la cocina", { top: "hogar-1/2" }],
  ["instalar un abanico de techo", { top: "hogar-1/2" }],
  ["dolor de espalda", { top: "bienestar-1" }],
  ["necesito relajarme el viernes en la noche", { top: "bienestar-1", day: "2026-12-25", from: 1080 }],
  // Manda'os: mover, cargar y armar no son «hogar»
  ["mover un sofá", { top: "mandaos-1/1" }],
  ["llevar una nevera de El Cangrejo a Costa del Este", { top: "mandaos-1" }],
  ["me ayudan a cargar unas cajas el sábado", { top: "mandaos-1", day: "2026-12-26" }],
  ["mudanza pequeña este fin de semana", { top: "mandaos-1/2", day: ["2026-12-26", "2026-12-27"] }],
  ["armar una cama de ikea", { top: "mandaos-2/1" }],
  ["alguien que me arme un closet mañana en la tarde", { top: "mandaos-2/1", day: "2026-12-22", from: 720, to: 1110 }],
  ["colgar cuadros", { top: "mandaos-2" }],
  ["ayudante por horas", { top: "mandaos-2/2" }],
  ["un mandado", { top: "mandaos-2/2" }],
  ["flete barato", { top: "mandaos-1/1" }],
  // Limpieza
  ["limpieza", { top: "limpieza-1" }],
  ["limpieza mañana a las 8", { top: "limpieza-1", day: "2026-12-22", from: 480 }],
  ["limpiesa de apartamento", { top: "limpieza-1/1" }],
  ["limpieza profunda en condado", { top: "limpieza-1/2", zone: "Condado del Rey" }],
  ["alguien que limpie la oficina el lunes", { top: "limpieza-2/1", day: "2026-12-21" }],
  ["limpiar despues de la mudanza", { top: "limpieza-2/2" }],
  ["entregar el apartamento limpio", { top: "limpieza-2/2" }],
  // Belleza
  ["corte de pelo", { top: "belleza-1/1" }],
  ["barveria en san fransisco", { top: "belleza-1", zone: "San Francisco" }],
  ["recorte y barba hoy a las 6", { top: "belleza-1/2", day: "2026-12-21", from: 1080 }],
  ["uñas en gel", { top: "belleza-2/3" }],
  ["unas en costa del este", { top: "belleza-2", zone: "Costa del Este" }],
  ["manicure por menos de 20", { top: "belleza-2/1", max: 20 }],
  ["pedicure el jueves a las 3", { top: "belleza-2/2", day: "2026-12-24", from: 900 }],
  // Bienestar
  ["masaje", { top: "bienestar-1" }],
  ["masage profundo", { top: "bienestar-1/2" }],
  ["limpieza facial", { top: "bienestar-1/3" }],
  ["yoga temprano", { top: "bienestar-2/1", from: 360 }],
  ["pilates en clayton mañana por la mañana", { top: "bienestar-2/2", zone: "Clayton", day: "2026-12-22", from: 360, to: 720 }],
  // Deportes
  ["padel el sabado a las 9", { top: "deportes-2", day: "2026-12-26", from: 540 }],
  ["cancha de fut 5 esta noche", { top: "deportes-1/1", day: "2026-12-21", from: 1080 }],
  ["fudbol 7 el viernes a las 8", { top: "deportes-1/2", day: "2026-12-25", slot: ["2026-12-25", 1200] }],
  ["una cancha para jugar bola", { top: "deportes-1" }],
  ["padel después de las 5 pm", { top: "deportes-2", from: 1020 }],
  ["pala y cancha entre 6 y 9 de la noche", { top: "deportes-2", from: 1080, to: 1260 }],
  // Clases
  ["clases de piano para mi hija", { top: "clases-1/1" }],
  ["aprender guitarra", { top: "clases-1/2" }],
  ["profesor de mate", { top: "clases-2/1" }],
  ["mi hijo fracasó matemáticas", { top: "clases-2/1" }],
  ["ingles los sabados", { top: "clases-2/2", day: "2026-12-26" }],
  // Mascotas
  ["bañar al perro", { top: "mascotas-1" }],
  ["cortarle el pelo a mi perrito", { top: "mascotas-1/1" }],
  ["grooming perro grande", { top: "mascotas-1/2" }],
  ["pasear al perro mañana temprano", { top: "mascotas-2", day: "2026-12-22", from: 360 }],
  ["alguien que saque a mi perro", { top: "mascotas-2" }],
  // Talents
  ["fotógrafo para cumpleaños", { top: "talents-1" }],
  ["fotos para linkedin", { top: "talents-1/1" }],
  ["música para una boda", { top: "talents-2" }],
  ["algo romántico para una cena en casco", { top: "talents-2", zone: "Casco Antiguo" }],
  ["serenata mañana en la noche", { top: "talents-2", day: "2026-12-22", from: 1080 }],
  // Fechas y horas
  ["limpieza pasado mañana", { top: "limpieza-1", day: "2026-12-23" }],
  ["corte el 24", { top: "belleza-1", day: "2026-12-24" }],
  ["necesito cargar un piano", { top: "mandaos-1/1" }],
  ["cancha techada mañana 7pm", { top: "deportes-2", day: "2026-12-22", from: 1140 }],
  ["masaje el 30 de diciembre a las 11 am", { top: "bienestar-1", day: "2026-12-30", from: 660 }],
  ["plomero antes de las 10", { top: "hogar-1/1", to: 600 }],
  ["corte a las 5 y media", { top: "belleza-1", from: 1050 }],
  ["yoga 6:00", { top: "bienestar-2/1", from: 1080 }],
  // Nombres propios
  ["barberia aldaba", { top: "belleza-1" }],
  ["spa bruma mañana", { top: "bienestar-1", day: "2026-12-22" }],
  ["clima sereno", { top: "hogar-2" }],
  // Escribiendo todavía
  ["limp", { top: "limpieza-1" }],
  ["plom", { top: "hogar-1/1" }],
];

describe("buscador", () => {
  it.each(BENCH)("%s", (query, want) => {
    const { intent, window, hits, top } = run(query);
    expect(hits.length, "sin resultados").toBeGreaterThan(0);
    if (want.top) expect(want.top.includes("/") ? top.service.id : top.business.id).toBe(want.top);
    if (want.day) expect(intent.days).toEqual([want.day].flat());
    if (want.from !== undefined) expect(window?.exact ?? window?.from).toBe(want.from);
    if (want.to !== undefined) expect(window?.to).toBe(want.to);
    if (want.zone) expect(intent.zone).toBe(want.zone);
    if (want.max !== undefined) expect(intent.maxPrice).toBe(want.max);
    if (want.slot) expect([top.slots[0].date, top.slots[0].minute]).toEqual(want.slot);
    expect(needsHelp(intent), "no debería necesitar IA").toBe(false);
  });

  it("si a esa hora no queda nada, lo dice y ofrece lo más cercano", () => {
    const { top, notes } = run("corte de pelo mañana a las 6 am");
    expect(notes[0]).toMatch(/Mañana a las 6:00.*no queda ninguna hora libre/);
    expect(top.onTime).toBe(false);
    expect([top.slots[0].date, top.slots[0].minute]).toEqual(["2026-12-22", 600]);
  });

  it("no ofrece un turno que ya está ocupado", () => {
    const start = epochOf("2026-12-22", 540);
    const { top } = run("mantenimiento de aire mañana a las 9", new Map([["hogar-2/2", [[start, start + 3600]]], ["hogar-2/1", [[start, start + 2700]]]]));
    expect(top.slots.every((s) => !(s.date === "2026-12-22" && s.minute === 540))).toBe(true);
  });

  it("dice la verdad cuando nadie ofrece el servicio", () => {
    const { missing, hits } = run("dj para mi fiesta el sábado");
    expect(missing).toBe("DJ");
    expect(hits.every((h) => h.business.category === "talents")).toBe(true);
  });

  it("dice la verdad cuando no hay nadie en la zona", () => {
    expect(run("limpieza en arraijan").notes[0]).toMatch(/Arraiján/);
    const { notes, hits } = run("corte de pelo en costa del este");
    expect(notes[0]).toMatch(/En Costa del Este todavía no hay nadie/);
    expect(hits[0].business.id).toBe("belleza-1");
  });

  it("pide ayuda a la IA solo cuando no entiende", () => {
    expect(needsHelp(understand("quiero sorprender a mi esposa", DEMO, NOW))).toBe(true);
    expect(needsHelp(understand("algo para entretener a los niños", DEMO, NOW))).toBe(true);
    expect(needsHelp(understand("plomero", DEMO, NOW))).toBe(false);
    expect(needsHelp(understand("en costa del este hoy", DEMO, NOW))).toBe(false);
  });

  it("solo con filtros muestra todo lo que encaja", () => {
    const { hits, intent } = run("hoy en costa del este");
    expect(intent.zone).toBe("Costa del Este");
    expect(new Set(hits.map((h) => h.business.zone))).toEqual(new Set(["Costa del Este"]));
  });

  it("quitar una etiqueta quita ese filtro", () => {
    const full = understand("masaje mañana a las 4 en obarrio hasta $60", DEMO, NOW);
    expect(chipsFor(full, full.window, DEMO).map((c) => c.key)).toEqual(["what", "day", "time", "zone", "price"]);
    const less = understand("masaje mañana a las 4 en obarrio hasta $60", DEMO, NOW, new Set(["zone", "price"] as const));
    expect(chipsFor(less, less.window, DEMO).map((c) => c.key)).toEqual(["what", "day", "time"]);
  });

  it("no confunde cantidades con horas", () => {
    expect(understand("futbol 5", DEMO, NOW).window).toBeNull();
    expect(understand("limpieza para 2 personas", DEMO, NOW).window).toBeNull();
    expect(understand("masaje de 60 minutos", DEMO, NOW).window).toBeNull();
    expect(understand("corte por 15 dolares", DEMO, NOW).maxPrice).toBe(15);
  });

  it("si la hora es ambigua usa la que queda más cerca de cuando atienden", () => {
    // El spa abre de 10 a 8: «a las 8» se lee como la noche y se ofrece el último turno.
    const { window, top } = run("masaje mañana a las 8");
    expect(window?.exact).toBe(1200);
    expect(top.slots.at(-1)?.minute).toBe(1140);
  });

  it("responde en menos de 5 ms", () => {
    run("masaje");
    const start = performance.now();
    for (let i = 0; i < 50; i += 1) run("limpiesa de apartamento mañana a las 8 en condado");
    expect((performance.now() - start) / 50).toBeLessThan(5);
  });
});

describe("lectura de la IA", () => {
  const options = buildOptions(DEMO);
  const index = (id: string) => options.find((o) => o.serviceId === id)!.index;

  it("solo acepta servicios, fechas, zonas y horas que existen", () => {
    const reading = parseReading(
      { servicios: [index("talents-2/1"), 999, "x", index("bienestar-1/1"), index("talents-2/1")], dia: "2027-05-01", desde: "19:00", hasta: "07:00", zona: "Marte", precioMax: -3 },
      options, DEMO, NOW,
    )!;
    expect(reading).toEqual({ picks: ["talents-2/1", "bienestar-1/1"], category: null, days: null, window: { from: 1140, to: 1440, label: expect.stringContaining("desde las 7:00") }, zone: null, maxPrice: null });
    expect(parseReading("hola", options, DEMO, NOW)).toBeNull();
  });

  it("ordena los resultados como dijo la IA y respeta lo que la persona escribió", () => {
    const base = understand("quiero sorprender a mi esposa el sábado", DEMO, NOW);
    const intent = withReading(base, { picks: ["bienestar-1/1", "talents-2/1"], category: "bienestar", days: ["2026-12-23"], window: null, zone: null, maxPrice: null });
    const { hits } = search(intent, DEMO, new Map(), NOW_S, NOW);
    expect(hits.map((h) => h.service.id)).toEqual(["bienestar-1/1", "talents-2/1"]);
    expect(intent.days).toEqual(["2026-12-26"]);
    expect(hits[0].slots[0].date).toBe("2026-12-26");
  });

  it("no le manda datos personales al modelo", () => {
    expect(withoutPersonalData("limpieza, soy Ana 6612-3456 ana@correo.com")).toBe("limpieza, soy Ana");
    expect(buildPrompt(options, ["Obarrio"], NOW)).not.toMatch(/@|\d{4}-\d{4}(?!-)/);
  });
});
