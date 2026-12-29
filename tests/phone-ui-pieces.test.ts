import { describe, expect, it } from "vitest";
import { dateTileParts } from "@/lib/date-tile";
import { answerChip, coverageChip, dueChip } from "@/lib/status-chip";

const css = readAppCss();

describe("date tile", () => {
  const today = "2026-12-28";
  it("counts the days left, and says «Hoy»", () => {
    expect(dateTileParts("2026-12-28", today)).toEqual({
      number: "Hoy",
      label: "",
    });
    expect(dateTileParts("2026-12-29", today)).toEqual({
      number: "1",
      label: "día",
    });
    // Over the year's end.
    expect(dateTileParts("2027-01-03", today)).toEqual({
      number: "6",
      label: "días",
    });
  });

  it("shows the day itself once it is past", () => {
    expect(dateTileParts("2026-12-01", today)).toEqual({
      number: "1",
      label: "dic",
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
import { readAppCss } from "./helpers/app-css";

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

  // The «sin responder» / «no pueden» tiles left with the unified Cobertura
  // (21/12/2026): one summary line replaces them, so their CSS is gone too.
  it("no longer styles the retired coverage tiles", () => {
    expect(css).not.toMatch(/\.coverage-facts\b/);
  });
});
