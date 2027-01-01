import { describe, expect, it } from "vitest";
import {
  areaPrepSchema,
  areaProgress,
  saveTaskInput,
  stateLabel,
} from "@/lib/area-prep";

const task = (required: boolean, done: boolean) => ({ required, done });

describe("areaProgress", () => {
  it("counts only Necesarias", () => {
    expect(
      areaProgress([task(true, true), task(true, false), task(false, false)]),
    ).toEqual({ required: 2, done: 1, label: "1 de 2 necesarias" });
  });
  it("says so when there is nothing required", () => {
    expect(areaProgress([task(false, false)]).label).toBe(
      "Sin tareas necesarias",
    );
    expect(areaProgress([]).required).toBe(0);
  });
});

describe("stateLabel", () => {
  it("uses the product wording", () => {
    expect(stateLabel("pending")).toBe("Pendiente");
    expect(stateLabel("ready")).toBe("Lista");
    expect(stateLabel("not_involved")).toBe("No interviene");
  });
});

describe("saveTaskInput", () => {
  const base = { title: "  Letras  ", note: "", required: "on" };
  it("trims, defaults and parses the form", () => {
    const parsed = saveTaskInput.parse({
      ...base,
      people: ["11111111-1111-4111-8111-111111111111"],
      responsible: "11111111-1111-4111-8111-111111111111",
    });
    expect(parsed).toMatchObject({
      title: "Letras",
      note: null,
      required: true,
    });
  });
  it("treats a missing checkbox as Opcional", () => {
    expect(saveTaskInput.parse({ title: "x", people: [] }).required).toBe(
      false,
    );
  });
  it("rejects empty and over-long titles and notes", () => {
    expect(() => saveTaskInput.parse({ title: "   ", people: [] })).toThrow();
    expect(() =>
      saveTaskInput.parse({ title: "x".repeat(121), people: [] }),
    ).toThrow();
    expect(() =>
      saveTaskInput.parse({ title: "x", note: "n".repeat(1001), people: [] }),
    ).toThrow();
  });
  // Acta L1562: «cierra» without being ticked as assigned used to be rejected,
  // which lost the form. The person who closes is now also an assignee.
  it("adds the one who closes to the assignees instead of rejecting the task", () => {
    const closer = "11111111-1111-4111-8111-111111111111";
    const other = "22222222-2222-4222-8222-222222222222";
    expect(
      saveTaskInput.parse({ title: "x", people: [], responsible: closer }),
    ).toMatchObject({ people: [closer], responsible: closer });
    expect(
      saveTaskInput.parse({
        title: "x",
        people: [other, closer],
        responsible: closer,
      }).people,
    ).toEqual([other, closer]);
  });
  it("still rejects more than 20 assignees once the closer is added", () => {
    const people = Array.from(
      { length: 20 },
      (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
    );
    expect(() =>
      saveTaskInput.parse({
        title: "x",
        people,
        responsible: "11111111-1111-4111-8111-111111111111",
      }),
    ).toThrow();
  });
});

describe("areaPrepSchema", () => {
  it("parses the list_area_prep payload", () => {
    const parsed = areaPrepSchema.parse({
      meetingId: "11111111-1111-4111-8111-111111111111",
      teamId: "22222222-2222-4222-8222-222222222222",
      state: "pending",
      canManage: true,
      tasks: [
        {
          id: "33333333-3333-4333-8333-333333333333",
          title: "Letras",
          note: null,
          required: true,
          done: false,
          doneAt: null,
          doneByProduction: false,
          canClose: true,
          assignees: [],
        },
      ],
    });
    expect(parsed.tasks).toHaveLength(1);
  });
  it("rejects an unknown state", () => {
    expect(() =>
      areaPrepSchema.parse({
        meetingId: "x",
        teamId: "y",
        state: "weird",
        canManage: false,
        tasks: [],
      }),
    ).toThrow();
  });
});

it("paints the selected state the same soft accent, never as ready or warning", async () => {
  const { cssValue } = await import("./helpers/css-rules");
  const selected =
    '.area-state .area-state-choice > button[aria-pressed="true"]';
  expect(cssValue(selected, "background")).toBe("var(--wash)");
  expect(cssValue(selected, "color")).toBe("var(--accent)");
});
