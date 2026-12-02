import { describe, expect, it } from "vitest";
import { computeAvailableSlots, isValidDateString, isWithinBookingWindow } from "@/lib/availability";
import type { ScheduleRow } from "@/types/database";

const schedule = (open: string, close: string, closed = false): ScheduleRow =>
  ({ id: "x", service_id: "s", day_of_week: 1, open_time: open, close_time: close, is_closed: closed }) as ScheduleRow;

// Lunes 7 de diciembre de 2026, 06:00 en Panamá (UTC-5)
const MONDAY = "2026-12-07";
const EARLY = new Date("2026-12-07T11:00:00Z");

describe("isValidDateString", () => {
  it("acepta fechas reales y rechaza las imposibles", () => {
    expect(isValidDateString("2026-12-07")).toBe(true);
    expect(isValidDateString("2026-02-30")).toBe(false);
    expect(isValidDateString("07/12/2026")).toBe(false);
  });
});

describe("isWithinBookingWindow", () => {
  it("permite de hoy a 13 días después, en hora de Panamá", () => {
    expect(isWithinBookingWindow("2026-12-07", 14, EARLY)).toBe(true);
    expect(isWithinBookingWindow("2026-12-20", 14, EARLY)).toBe(true);
    expect(isWithinBookingWindow("2026-12-21", 14, EARLY)).toBe(false);
    expect(isWithinBookingWindow("2026-12-06", 14, EARLY)).toBe(false);
  });

  it("a las 23:30 de Panamá todavía es el mismo día aunque en UTC ya sea mañana", () => {
    const lateNight = new Date("2026-12-08T04:30:00Z"); // 23:30 del 7 en Panamá
    expect(isWithinBookingWindow("2026-12-07", 14, lateNight)).toBe(true);
  });
});

describe("computeAvailableSlots", () => {
  it("genera franjas del tamaño del servicio dentro del horario", () => {
    const r = computeAvailableSlots({ dateStr: MONDAY, slotDurationMinutes: 60, schedule: schedule("08:00", "12:00"), busySlots: [], now: EARLY });
    expect(r.slots.map((s) => s.startTime)).toEqual(["08:00", "09:00", "10:00", "11:00"]);
  });

  it("no ofrece una franja que se pasaría de la hora de cierre", () => {
    const r = computeAvailableSlots({ dateStr: MONDAY, slotDurationMinutes: 90, schedule: schedule("08:00", "12:00"), busySlots: [], now: EARLY });
    expect(r.slots.map((s) => s.startTime)).toEqual(["08:00", "09:30"]);
  });

  it("quita las franjas ocupadas y las que se solapan", () => {
    const r = computeAvailableSlots({
      dateStr: MONDAY,
      slotDurationMinutes: 60,
      schedule: schedule("08:00", "12:00"),
      busySlots: [{ slot_start: "2026-12-07T09:30:00-05:00", slot_end: "2026-12-07T10:30:00-05:00" }],
      now: EARLY,
    });
    expect(r.slots.map((s) => s.startTime)).toEqual(["08:00", "11:00"]);
  });

  it("no ofrece horas que ya pasaron", () => {
    const at930 = new Date("2026-12-07T14:30:00Z"); // 09:30 en Panamá
    const r = computeAvailableSlots({ dateStr: MONDAY, slotDurationMinutes: 60, schedule: schedule("08:00", "12:00"), busySlots: [], now: at930 });
    expect(r.slots.map((s) => s.startTime)).toEqual(["10:00", "11:00"]);
  });

  it("un día cerrado o sin horario no tiene franjas", () => {
    expect(computeAvailableSlots({ dateStr: MONDAY, slotDurationMinutes: 60, schedule: schedule("08:00", "12:00", true), busySlots: [], now: EARLY }).isClosed).toBe(true);
    expect(computeAvailableSlots({ dateStr: MONDAY, slotDurationMinutes: 60, schedule: null, busySlots: [], now: EARLY }).slots).toEqual([]);
  });
});
