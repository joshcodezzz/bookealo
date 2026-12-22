import { describe, expect, it } from "vitest";
import { computeAvailableSlots } from "@/lib/availability";
import type { BusyRange } from "@/lib/catalog-types";
import { getPanamaDayOfWeek } from "@/lib/dates";
import { indexBusy, nextSlots, slotsOn } from "@/lib/slots";
import { hourTone, skyGradient, skyLinear } from "@/lib/sky";
import { dayLabel, epochOf, formatDuration, formatMinute, minuteToClock, momentAt } from "@/lib/when";

const clock = (minute: number) => minuteToClock(minute);

describe("horas libres en el navegador", () => {
  it("da exactamente lo mismo que la cuenta del servidor", () => {
    let seed = 11;
    const random = (n: number) => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed % n;
    };
    for (let round = 0; round < 300; round += 1) {
      const date = `2026-12-${String(21 + random(10)).padStart(2, "0")}`;
      const open = 300 + random(12) * 30;
      const close = open + random(24) * 30;
      const minutes = [30, 45, 60, 90, 120][random(5)];
      const now = epochOf(date, random(1440) - 200);
      const busy: BusyRange[] = Array.from({ length: random(6) }, () => {
        const start = epochOf(date, open + random(40) * 15);
        return ["s", start, start + [30, 60, 90][random(3)] * 60];
      });
      const week = Array.from({ length: 7 }, (_, d) => (d === getPanamaDayOfWeek(date) && close > open ? ([open, close] as [number, number]) : null));
      const mine = slotsOn({ id: "s", minutes, week }, date, indexBusy(busy), now).map((s) => clock(s.minute));
      const server = computeAvailableSlots({
        dateStr: date,
        slotDurationMinutes: minutes,
        schedule: close > open ? { id: "h", service_id: "s", day_of_week: getPanamaDayOfWeek(date), open_time: clock(open), close_time: clock(close), is_closed: false } : null,
        busySlots: busy.map(([, a, b]) => ({ slot_start: new Date(a * 1000).toISOString(), slot_end: new Date(b * 1000).toISOString() })),
        now: new Date(now * 1000),
      }).slots.map((s) => s.startTime);
      expect(mine).toEqual(server);
    }
  });

  it("sigue al día siguiente y no pasa de los 14 días que acepta la base", () => {
    const service = { id: "s", minutes: 60, week: Array.from({ length: 7 }, () => [540, 660] as [number, number]) };
    const now = epochOf("2026-12-21", 630);
    const slots = nextSlots(service, { date: "2026-12-21", minute: 630 }, new Map(), now, 40);
    expect([slots[0].date, slots[0].minute]).toEqual(["2026-12-22", 540]);
    expect(slots.at(-1)?.date).toBe("2027-01-03");
  });
});

describe("horas en español de Panamá", () => {
  it("escribe horas, días y duraciones", () => {
    const plain = (text: string) => text.replace(/ /g, " ");
    expect(plain(formatMinute(0))).toBe("12:00 a. m.");
    expect(plain(formatMinute(765))).toBe("12:45 p. m.");
    expect(plain(formatDuration(90))).toBe("1 h 30 min");
    expect(dayLabel("2026-12-22", "2026-12-21")).toBe("Mañana");
    expect(dayLabel("2026-12-26", "2026-12-21")).toBe("Sábado 26");
    expect(momentAt(epochOf("2026-12-21", 1439) * 1000)).toEqual({ date: "2026-12-21", minute: 1439 });
  });
});

describe("cielo", () => {
  it("aguanta texto blanco en la parte alta a cualquier hora", () => {
    for (let minute = 0; minute < 1440; minute += 10) {
      const [, , mid, zenith] = skyLinear(minute);
      for (const [r, g, b] of [mid, zenith]) {
        const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        // 4,5:1 con blanco
        expect(1.05 / (luminance + 0.05), `minuto ${minute}`).toBeGreaterThan(4.5);
      }
    }
  });

  it("da colores válidos a toda hora", () => {
    for (let minute = -60; minute < 1500; minute += 7) {
      expect(hourTone(minute)).toMatch(/^rgb\(\d+ \d+ \d+\)$/);
      expect(skyGradient(minute)).toContain("linear-gradient");
    }
  });
});
