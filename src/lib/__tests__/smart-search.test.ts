import { describe, expect, it } from "vitest";
import { interpretLocally, sanitizeFilters } from "@/lib/smart-search";

const ZONES = ["Costa del Este", "San Francisco", "Bella Vista"];

describe("interpretLocally", () => {
  it("entiende categoría, zona, hoy y precio máximo", () => {
    expect(interpretLocally("barbería hoy en Costa del Este hasta $20", ZONES)).toEqual({
      category: "belleza",
      zone: "Costa del Este",
      today: true,
      maxPrice: 20,
      terms: [],
    });
  });

  it("no inventa nada si la frase no dice nada útil", () => {
    expect(interpretLocally("hola", ZONES)).toBeNull();
  });
});

describe("sanitizeFilters (lo que devuelve la IA)", () => {
  it("descarta categorías y zonas inventadas", () => {
    const f = sanitizeFilters({ category: "casinos", zone: "Marte", today: "si", maxPrice: -5, terms: ["Frank", 3, "x"] }, ZONES);
    expect(f).toEqual({ category: null, zone: null, today: false, maxPrice: null, terms: ["frank"] });
  });

  it("acepta valores válidos aunque cambie mayúsculas o tildes", () => {
    const f = sanitizeFilters({ category: "deportes", zone: "costa del este", today: true, maxPrice: 24.6 }, ZONES);
    expect(f).toMatchObject({ category: "deportes", zone: "Costa del Este", today: true, maxPrice: 25 });
  });
});
