import { describe, expect, it } from "vitest";
import { artFor, objectName } from "@/lib/art";

describe("objeto propio para quien no ha subido su foto", () => {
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

describe("objeto o foto", () => {
  it("distingue un objeto propio de la foto de un negocio", () => {
    expect(objectName("/renders/talents-1")).toBe("talents-1");
    expect(objectName("/renders/talents-1.avif")).toBe("talents-1");
    expect(objectName("https://ejemplo.supabase.co/storage/v1/object/public/fotos/talents-1.jpg")).toBeNull();
    expect(objectName(null)).toBeNull();
  });
});
