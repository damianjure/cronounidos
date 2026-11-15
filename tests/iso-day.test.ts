import { expect, it } from "vitest";
import { isIsoDay, orderedRange } from "../src/lib/iso-day";
import { reportRange } from "../src/lib/reports";

it("solo acepta días reales", () => {
  expect(isIsoDay("2026-02-28")).toBe(true);
  expect(isIsoDay("2028-02-29")).toBe(true);
  expect(isIsoDay("2026-02-31")).toBe(false);
  expect(isIsoDay("2026-13-01")).toBe(false);
  expect(isIsoDay("26-1-1")).toBe(false);
  expect(isIsoDay(undefined)).toBe(false);
});
it("un rango invertido se ordena y un día inválido se descarta", () => {
  expect(orderedRange("2026-03-10", "2026-03-01")).toEqual({
    from: "2026-03-01",
    to: "2026-03-10",
  });
  expect(orderedRange("2026-02-31", "2026-03-01")).toEqual({
    from: null,
    to: "2026-03-01",
  });
});
it("el informe usa los valores por defecto ante un día inválido o invertido", () => {
  const now = new Date("2026-06-15T12:00:00Z");
  const bad = reportRange({ desde: "2026-02-31", hasta: "2026-03-01" }, now);
  expect(bad.from).not.toBe("2026-02-31");
  expect(bad.to).toBe("2026-03-01");
  const swapped = reportRange(
    { desde: "2026-03-10", hasta: "2026-03-01" },
    now,
  );
  expect(swapped).toEqual({ from: "2026-03-01", to: "2026-03-10" });
});
