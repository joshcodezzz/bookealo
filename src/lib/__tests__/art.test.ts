import { describe, expect, it } from "vitest";
import { artFor } from "@/lib/art";

describe("foto propia para quien no ha subido la suya", () => {
  it.each([
    ["talents", ["Lente Norte Fotografía", "Sesión de retrato"], "/renders/talents-1"],
    ["talents", ["Dúo Marea", "Música en vivo"], "/renders/talents-2"],
    ["talents", ["Chef a domicilio"], "/renders/talents-2"],
    ["mandaos", ["Pickup Norte", "Acarreo con pickup"], "/renders/mandaos-1"],
    ["mandaos", ["Manos Listas", "Armado de muebles"], "/renders/mandaos-2"],
    ["hogar", ["Taller Plomada", "Visita de plomería"], "/renders/hogar-1"],
    ["hogar", ["Clima Sereno", "Mantenimiento de aire acondicionado"], "/renders/hogar-2"],
    ["belleza", ["Barbería Aldaba", "Corte y barba"], "/renders/belleza-1"],
    ["belleza", ["Estudio Nácar", "Uñas"], "/renders/belleza-2"],
    ["deportes", ["Cancha La Doce", "Fútbol 5"], "/renders/deportes-1"],
    ["deportes", ["Pádel Mirador"], "/renders/deportes-2"],
    ["mascotas", ["Paseos Colita", "Paseo de 1 hora"], "/renders/mascotas-2"],
  ] as const)("%s: %j", (category, texts, expected) => {
    expect(artFor(category, [...texts])).toBe(expected);
  });
});
