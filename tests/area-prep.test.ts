import { describe, expect, it } from "vitest";
import {
  areaPrepSchema,
  areaProgress,
  nextAreaState,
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

describe("nextAreaState (mirrors the database rule)", () => {
  it("becomes Lista when every Necesaria is done", () => {
    expect(nextAreaState("pending", [task(true, true)], false)).toBe("ready");
  });
  it("ignores Opcionales and stays Pendiente with pending Necesarias", () => {
    expect(
      nextAreaState("pending", [task(true, true), task(true, false)], false),
    ).toBe("pending");
    expect(nextAreaState("pending", [task(false, false)], false)).toBe(
      "pending",
    );
  });
  it("does not turn an empty area into Lista", () => {
    expect(nextAreaState("pending", [], false)).toBe("pending");
  });
  it("drops Lista when a Necesaria is undone or added", () => {
    expect(nextAreaState("ready", [task(true, false)], false)).toBe("pending");
  });
  it("keeps No interviene until new work appears (A36)", () => {
    expect(nextAreaState("not_involved", [], false)).toBe("not_involved");
    expect(nextAreaState("not_involved", [task(true, false)], true)).toBe(
      "pending",
    );
  });
  it("keeps a manual Lista while nothing changes", () => {
    expect(nextAreaState("ready", [task(true, true)], false)).toBe("ready");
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

describe("area status visual semantics", () => {
  it("keeps pending amber, ready green and not-involved neutral", async () => {
    const { stateTone } = await import("@/lib/area-prep");
    expect(stateTone("pending")).toBe("pending");
    expect(stateTone("ready")).toBe("success");
    expect(stateTone("not_involved")).toBe("neutral");
  });
});

it("does not color the selected pending or inactive controls as ready", async () => {
  const { cssValue } = await import("./helpers/css-rules");
  expect(
    cssValue(
      '.area-state-choice > button[aria-pressed="true"][value="pending"]',
      "background",
    ),
  ).toBe("var(--coverage-yellow-bg)");
  expect(
    cssValue(
      '.area-state-choice > button[aria-pressed="true"][value="not_involved"]',
      "color",
    ),
  ).toBe("var(--status-gray)");
});
