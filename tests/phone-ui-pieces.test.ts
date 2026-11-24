import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dateTileParts } from "@/lib/date-tile";
import { answerChip, coverageChip, dueChip } from "@/lib/status-chip";

const css = readFileSync("src/app/globals.css", "utf8");

describe("date tile", () => {
  it("prints the month for the original tile and the weekday for «Dom 22»", () => {
    expect(dateTileParts("2026-11-22")).toEqual({ label: "nov", day: 22 });
    expect(dateTileParts("2026-11-22", "weekday")).toEqual({
      label: "dom",
      day: 22,
    });
    expect(dateTileParts("2026-11-19", "weekday").label).toBe("jue");
  });

  it("uses the calendar day, never the neighbour, near midnight in Argentina", () => {
    expect(dateTileParts("2026-12-01", "weekday")).toEqual({
      label: "mar",
      day: 1,
    });
  });
});

describe("status chips", () => {
  it("answers with yellow waiting, red cannot and green confirmed, always with a label", () => {
    expect(answerChip("pending")).toMatchObject({
      tone: "warn",
      label: "Pendiente",
    });
    expect(answerChip("unsure")).toMatchObject({
      tone: "warn",
      label: "Aún no lo sé",
    });
    expect(answerChip("unavailable")).toMatchObject({
      tone: "bad",
      icon: "x",
      label: "No puede",
    });
    expect(answerChip("confirmed")).toMatchObject({
      tone: "ok",
      label: "Confirmado",
    });
  });

  it("turns a task red only once it is overdue", () => {
    expect(dueChip(false).tone).toBe("warn");
    expect(dueChip(true)).toMatchObject({ tone: "bad", label: "Vencida" });
  });

  it("maps the coverage color to the same tones and prints the percent", () => {
    expect(coverageChip(41, "red")).toMatchObject({
      tone: "bad",
      label: "41 %",
    });
    expect(coverageChip(0, "yellow").tone).toBe("warn");
    expect(coverageChip(95, "green")).toMatchObject({
      tone: "ok",
      icon: "check",
    });
    expect(coverageChip(0, "gray").tone).toBe("neutral");
  });
});

describe("phone UI pieces", () => {
  it("keeps the touch target of a whole row at 44 px", () => {
    const rule = css.match(/\.tap-row > a\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(rule).toContain("min-height: 44px");
  });
});

import { attentionDetail } from "@/lib/staffing/coverage";

describe("Cobertura › Puestos", () => {
  it("writes the line under a meeting in «Para atender»", () => {
    expect(
      attentionDetail({ missing: 7, criticalMissing: 1, unavailable: 1 }),
    ).toBe("Faltan 7 · 1 crítico · 1 no puede");
    expect(
      attentionDetail({ missing: 1, criticalMissing: 0, unavailable: 0 }),
    ).toBe("Falta 1");
    expect(
      attentionDetail({ missing: 3, criticalMissing: 2, unavailable: 2 }),
    ).toBe("Faltan 3 · 2 críticos · 2 no pueden");
  });

  it("colors «sin responder» yellow and «no pueden» red with the coverage tokens", () => {
    expect(css).toMatch(
      /\.coverage-facts > \[data-tone="warn"\][^}]*--coverage-yellow-bg/,
    );
    expect(css).toMatch(
      /\.coverage-facts > \[data-tone="bad"\][^}]*--coverage-red-bg/,
    );
  });
});
