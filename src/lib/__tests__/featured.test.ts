import { describe, expect, it } from "vitest";
import { featuredSeed, isFeaturedActive, promoteFeatured } from "@/lib/featured";

const make = (id: string, featured = false, listedOnly = false) => ({ id, featured, listedOnly });

describe("isFeaturedActive", () => {
  const now = Date.parse("2027-04-01T12:00:00Z");
  it("solo cuenta fechas futuras válidas", () => {
    expect(isFeaturedActive("2027-04-10T00:00:00Z", now)).toBe(true);
    expect(isFeaturedActive("2027-03-30T00:00:00Z", now)).toBe(false);
    expect(isFeaturedActive(null, now)).toBe(false);
    expect(isFeaturedActive("basura", now)).toBe(false);
  });
});

describe("promoteFeatured", () => {
  it("no toca la lista si no hay destacados", () => {
    const list = [make("a"), make("b")];
    expect(promoteFeatured(list, "s")).toBe(list);
  });

  it("pone primero al destacado, lo marca y deja el resto en orden", () => {
    const result = promoteFeatured([make("a"), make("b"), make("c", true), make("d")], "s");
    expect(result.map((r) => r.id)).toEqual(["c", "a", "b", "d"]);
    expect(result[0].promoted).toBe(true);
    expect(result.slice(1).every((r) => !r.promoted)).toBe(true);
  });

  it("da como máximo un lugar por cada seis resultados", () => {
    const list = [make("a", true), make("b", true), make("c", true), make("d"), make("e"), make("f")];
    expect(promoteFeatured(list, "s").filter((r) => r.promoted)).toHaveLength(1);
    const twelve = [...list, ...["g", "h", "i", "j", "k", "l"].map((id) => make(id))];
    expect(promoteFeatured(twelve, "s").filter((r) => r.promoted)).toHaveLength(2);
  });

  it("nunca adelanta una ficha informativa", () => {
    const result = promoteFeatured([make("a"), make("b", true, true)], "s");
    expect(result.map((r) => r.id)).toEqual(["a", "b"]);
  });

  it("turna a los destacados según la semilla del día", () => {
    const list = ["a", "b", "c", "d", "e", "f"].map((id) => make(id, true));
    const firsts = new Set(
      ["2027-04-01", "2027-04-02", "2027-04-03", "2027-04-04", "2027-04-05", "2027-04-06", "2027-04-07"].map(
        (day) => promoteFeatured(list, day)[0].id,
      ),
    );
    expect(firsts.size).toBeGreaterThan(1);
  });
});

describe("featuredSeed", () => {
  it("usa la fecha de Panamá", () => {
    // 3 a. m. UTC del 2 de abril = 10 p. m. del 1 de abril en Panamá
    expect(featuredSeed(new Date("2027-04-02T03:00:00Z"))).toBe("2027-04-01");
  });
});
