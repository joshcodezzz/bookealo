import { editDistance, normalizeText, soundKey } from "@/lib/search/text";

/** Otros nombres con los que se conoce cada zona (sin tildes). */
const ALIASES: Record<string, string[]> = {
  "casco antiguo": ["casco viejo", "casco", "san felipe"],
  "costa del este": ["costa este", "cde", "costa"],
  "san francisco": ["san fran", "sanfran", "sf"],
  "bella vista": ["bellavista", "calle uruguay"],
  "el cangrejo": ["cangrejo", "via argentina"],
  "punta pacifica": ["pacifica"],
  "condado del rey": ["condado"],
  "santa maria": ["sta maria"],
  "juan diaz": ["juandiaz"],
  "el dorado": ["dorado", "tumba muerto"],
  marbella: ["avenida balboa", "ave balboa", "cinta costera"],
  obarrio: ["calle 50", "area bancaria", "zona bancaria"],
  albrook: ["albrook mall"],
};

/** Zonas que quedan al lado, para ofrecer lo más cercano cuando no hay nada en la que se pidió. */
const NEAR: Record<string, string[]> = {
  "casco antiguo": ["marbella", "bella vista", "el cangrejo", "albrook"],
  "bella vista": ["el cangrejo", "obarrio", "marbella", "san francisco"],
  "el cangrejo": ["bella vista", "obarrio", "marbella", "el dorado"],
  obarrio: ["marbella", "el cangrejo", "bella vista", "san francisco"],
  marbella: ["obarrio", "bella vista", "punta pacifica", "el cangrejo"],
  "san francisco": ["punta pacifica", "obarrio", "costa del este", "bella vista"],
  "punta pacifica": ["san francisco", "marbella", "obarrio"],
  "costa del este": ["santa maria", "san francisco", "juan diaz"],
  "santa maria": ["costa del este", "juan diaz"],
  "juan diaz": ["santa maria", "costa del este"],
  "el dorado": ["condado del rey", "el cangrejo", "albrook"],
  "condado del rey": ["el dorado", "clayton", "albrook"],
  clayton: ["albrook", "condado del rey"],
  albrook: ["clayton", "el dorado", "casco antiguo"],
};

export type ZoneMatch = { zone: string; text: string };

/** Busca una de las zonas del catálogo dentro de una frase ya normalizada, tolerando faltas. */
export function findZone(query: string, zones: string[]): ZoneMatch | null {
  const options = zones
    .flatMap((zone) => {
      const name = normalizeText(zone);
      return [name, ...(ALIASES[name] ?? [])].map((alias) => ({ zone, alias }));
    })
    .sort((a, b) => b.alias.length - a.alias.length);

  for (const { zone, alias } of options) {
    const at = new RegExp(`(?:^|[^a-z0-9])(${alias.replace(/ /g, "\\s+")})(?=$|[^a-z0-9])`).exec(query);
    if (at) return { zone, text: at[1] };
  }

  const tokens = query.split(/[^a-z0-9]+/).filter(Boolean);
  for (const { zone, alias } of options) {
    const size = alias.split(" ").length;
    if (alias.length < 6) continue;
    for (let i = 0; i + size <= tokens.length; i += 1) {
      const part = tokens.slice(i, i + size).join(" ");
      if (Math.abs(part.length - alias.length) > 2 || part[0] !== alias[0]) continue;
      if (soundKey(part) === soundKey(alias) || editDistance(part, alias, alias.length > 9 ? 2 : 1) <= (alias.length > 9 ? 2 : 1)) return { zone, text: part };
    }
  }
  return null;
}

/** 0 = misma zona, 1–4 = vecina, 9 = lejos o desconocida */
export function zoneDistance(from: string, to: string | null): number {
  if (!to) return 9;
  const [a, b] = [normalizeText(from), normalizeText(to)];
  if (a === b) return 0;
  const index = (NEAR[a] ?? []).indexOf(b);
  return index < 0 ? 9 : index + 1;
}
