/**
 * El cielo de Panamá a cada hora. Es la pieza de identidad de Bookealo: la portada, el color de cada
 * turno y la cabecera de la reserva salen de esta misma tabla.
 *
 * Las horas van en minutos desde medianoche (hora de Panamá).
 */

type RGB = [number, number, number];

/** [minuto, horizonte, bajo, medio, cenit]. El medio y el cenit aguantan texto blanco a toda hora. */
const SKY: [number, string, string, string, string][] = [
  [0, "#1a2148", "#101638", "#0a0f2a", "#050819"],
  [270, "#1f2450", "#141a40", "#0b1030", "#060a1f"],
  [320, "#8a4f6d", "#4a3268", "#1f2352", "#0b1030"],
  [360, "#ffc489", "#ee8f73", "#5f4c80", "#1c2656"],
  [390, "#ffdca6", "#f3b290", "#54689f", "#22407f"],
  [430, "#fbe6c8", "#a9cbe4", "#3c78b6", "#1f5a9f"],
  [540, "#e3f1f7", "#8cc3ee", "#2c74bd", "#185aa6"],
  [720, "#d3ebf8", "#6db4ee", "#226cc0", "#0f54ab"],
  [900, "#efe9d8", "#86bfea", "#2a70bb", "#1656a4"],
  [1005, "#ffdca0", "#d9b08a", "#3d6ea6", "#1f4f96"],
  [1060, "#ffc873", "#f29a62", "#5c5f97", "#24408a"],
  [1095, "#ffb25c", "#ec6f50", "#5e3f7f", "#1f2a66"],
  [1125, "#f58d62", "#b54a72", "#41306f", "#161d50"],
  [1170, "#8a4c80", "#4c306c", "#1f2356", "#0b1238"],
  [1230, "#3a2f63", "#20234f", "#101638", "#070c25"],
  [1320, "#232a56", "#141a40", "#0b102c", "#050819"],
  [1440, "#1a2148", "#101638", "#0a0f2a", "#050819"],
];

/** Color con el que se reconoce cada hora en los turnos: el que domina el cielo en ese momento. */
const TONE: [number, string][] = [
  [0, "#1a2150"],
  [300, "#4a3a78"],
  [360, "#ee8f73"],
  [420, "#f7bf86"],
  [480, "#9fcbe9"],
  [600, "#5fa9e6"],
  [720, "#2f86dc"],
  [840, "#4a9ae2"],
  [900, "#8fc6ea"],
  [960, "#f2cf8a"],
  [1020, "#ffb45e"],
  [1080, "#f7793f"],
  [1125, "#cf4f70"],
  [1170, "#7a4a96"],
  [1230, "#433f8c"],
  [1320, "#262c66"],
  [1440, "#1a2150"],
];

function hex(color: string): RGB {
  const n = Number.parseInt(color.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const toLinear = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const toByte = (v: number) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));

function mix(a: string, b: string, t: number): RGB {
  const [x, y] = [hex(a), hex(b)];
  // La mezcla se hace en luz lineal: en sRGB los atardeceres se ensucian a mitad de camino.
  return [0, 1, 2].map((i) => toLinear(x[i]) * (1 - t) + toLinear(y[i]) * t) as RGB;
}

const css = (rgb: RGB) => `rgb(${rgb.map(toByte).join(" ")})`;

export const DAY_MINUTES = 1440;

function wrap(minute: number): number {
  return ((minute % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
}

function segment<T extends [number, ...unknown[]]>(table: T[], minute: number): [T, T, number] {
  const m = wrap(minute);
  let i = 0;
  while (i < table.length - 2 && m >= table[i + 1][0]) i += 1;
  const [a, b] = [table[i], table[i + 1]];
  return [a, b, (m - a[0]) / (b[0] - a[0])];
}

/** Los cuatro colores del cielo en luz lineal: horizonte, bajo, medio y cenit. */
export function skyLinear(minute: number): [RGB, RGB, RGB, RGB] {
  const [a, b, t] = segment(SKY, minute);
  return [mix(a[1], b[1], t), mix(a[2], b[2], t), mix(a[3], b[3], t), mix(a[4], b[4], t)];
}

/** Degradado CSS del cielo, del cenit (arriba) al horizonte (abajo). */
export function skyGradient(minute: number, direction = "to bottom"): string {
  const [h, l, m, z] = skyLinear(minute).map(css);
  return `linear-gradient(${direction}, ${z} 0%, ${m} 50%, ${l} 84%, ${h} 100%)`;
}

export function hourTone(minute: number): string {
  const [a, b, t] = segment(TONE, minute);
  return css(mix(a[1], b[1], t));
}

/** De día la página se ve de día. Amanece a las 6:15 y anochece a las 18:20 todo el año, minutos más o menos. */
export const SUNRISE = 375;
export const SUNSET = 1100;

export function isDaytime(minute: number): boolean {
  const m = wrap(minute);
  return m >= SUNRISE && m < SUNSET;
}

/** Altura del astro visible (sol de día, luna de noche) entre 0 y 1, para el disco de cada turno. */
export function bodyPosition(minute: number): { day: boolean; x: number; y: number } {
  const m = wrap(minute);
  const day = isDaytime(m);
  const length = day ? SUNSET - SUNRISE : DAY_MINUTES - (SUNSET - SUNRISE);
  const from = day ? SUNRISE : SUNSET;
  const t = wrap(m - from) / length;
  return { day, x: t, y: Math.sin(Math.PI * t) };
}
