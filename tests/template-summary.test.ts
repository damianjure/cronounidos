import { describe, expect, it } from "vitest";
import { templateSummary, templateSummaryLabel } from "@/lib/editor/templates";

describe("resumen de una plantilla de reunión", () => {
  it("counts the activities and adds their durations", () => {
    const definition = {
      blocks: [
        { durationSeconds: 600 },
        { durationSeconds: 900 },
        { durationSeconds: 300 },
        { durationSeconds: 1800 },
      ],
    };
    expect(templateSummary(definition)).toEqual({ count: 4, seconds: 3600 });
    expect(templateSummaryLabel(definition)).toBe("4 actividades · 1 h");
  });
  it("says hours and minutes the way En vivo does", () => {
    expect(
      templateSummaryLabel({
        blocks: [{ durationSeconds: 4500 }, { durationSeconds: 0 }],
      }),
    ).toBe("2 actividades · 1 h 15 min");
    expect(templateSummaryLabel({ blocks: [{ durationSeconds: 1800 }] })).toBe(
      "1 actividad · 30 min",
    );
  });
  it("does not trust a definition it cannot read", () => {
    expect(templateSummaryLabel({})).toBe("Sin actividades");
    expect(templateSummaryLabel(null)).toBe("Sin actividades");
    expect(templateSummaryLabel({ blocks: "x" })).toBe("Sin actividades");
    expect(
      templateSummary({ blocks: [{ durationSeconds: "10" }, null] }),
    ).toEqual({ count: 2, seconds: 0 });
  });
});

it("does not count section headers as activities", () => {
  const blocks = [
    { kind: "header", durationSeconds: 0 },
    { durationSeconds: 1800 },
    { kind: "free", durationSeconds: 600 },
  ];
  expect(templateSummaryLabel({ blocks })).toBe("2 actividades · 40 min");
  expect(templateSummaryLabel({ blocks: blocks.slice(0, 1) })).toBe(
    "Sin actividades",
  );
});
