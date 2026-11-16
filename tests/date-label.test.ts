import { describe, it, expect } from "vitest";
import { dateLabel, dateTimeLabel, timeLabel } from "@/lib/date-label";
const zone = "America/Argentina/Buenos_Aires";
it("renders canonical date locally without a timezone day shift", () => {
  expect(dateLabel("2026-10-21")).toBe("21 de octubre de 2026");
  expect(dateLabel("2026-03-08")).toBe("8 de marzo de 2026");
});
it("does not normalize invalid calendar input into a different day", () => {
  for (const value of ["", "invalid", "2026-02-31"])
    expect(dateLabel(value)).toBe(value);
});
it("renders times in 24h in the meeting timezone, never a. m./p. m.", () => {
  expect(timeLabel("2026-10-25T13:05:09Z", zone)).toBe("10:05");
  expect(timeLabel("2026-10-25T20:30:00Z", zone)).toBe("17:30");
  expect(timeLabel("2026-10-25T03:00:00Z", zone)).toBe("00:00");
  expect(
    timeLabel(Date.parse("2026-10-25T13:05:09Z"), zone, { seconds: true }),
  ).toBe("10:05:09");
  expect(timeLabel("2026-10-25T13:05:09Z", "UTC")).toBe("13:05");
});
it("renders date and time together in 24h", () => {
  expect(dateTimeLabel("2026-10-25T20:30:00Z", zone)).toBe("25/10/2026 17:30");
});
it("keeps invalid instants visible instead of throwing", () => {
  expect(timeLabel("not-a-date", zone)).toBe("—");
  expect(dateTimeLabel("not-a-date", zone)).toBe("—");
});

it("shortens a dated meeting option without losing the distinctive title", async () => {
  const { meetingOptionLabel } = await import("@/lib/date-label");
  expect(
    meetingOptionLabel("2026-11-06", "ENP 2026 · Viernes 6 de noviembre"),
  ).toBe("vie 6 nov · ENP 2026");
  expect(meetingOptionLabel("2026-11-06", "Celebración")).toBe(
    "vie 6 nov · Celebración",
  );
  expect(meetingOptionLabel("2026-11-06", "Viernes 6 de noviembre")).toBe(
    "vie 6 nov · Viernes 6 de noviembre",
  );
  expect(meetingOptionLabel("invalid", "Prueba")).toBe("invalid · Prueba");
});

import { fullDateLabel, titleWithoutDate } from "../src/lib/date-label";
describe("titleWithoutDate", () => {
  it("quita el último segmento que repite la fecha", () => {
    expect(
      titleWithoutDate("Reunión · sábado 15 de noviembre", "2026-11-15"),
    ).toBe("Reunión");
    expect(
      titleWithoutDate(
        "Reunión · domingo 15 de noviembre de 2026",
        "2026-11-15",
      ),
    ).toBe("Reunión");
  });
  it("conserva nombres propios, títulos de un solo segmento y fechas inválidas", () => {
    expect(titleWithoutDate("Reunión · Bautismos", "2026-11-15")).toBe(
      "Reunión · Bautismos",
    );
    expect(titleWithoutDate("15 de noviembre", "2026-11-15")).toBe(
      "15 de noviembre",
    );
    expect(titleWithoutDate("A · 15 de noviembre", "no-es-fecha")).toBe(
      "A · 15 de noviembre",
    );
  });
});
it("fullDateLabel respeta la zona horaria", () => {
  const at = "2026-11-16T01:00:00Z";
  expect(fullDateLabel(at, "America/Argentina/Buenos_Aires")).toBe(
    "domingo, 15 de noviembre de 2026",
  );
  expect(fullDateLabel(at, "UTC")).toBe("lunes, 16 de noviembre de 2026");
});
