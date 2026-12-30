import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
vi.mock("@/app/(interno)/cronograma/actions", () => ({
  createMeeting: vi.fn(),
  baseAnswerSummary: vi.fn(),
  worshipDayOffer: vi.fn(),
}));
vi.mock("@/app/(interno)/cronograma/nueva/preview-actions", () => ({
  creationPreview: vi.fn(),
  meetingsOnDay: vi.fn(),
}));
vi.mock("@/lib/rehearsal-actions", () => ({ createTeamRehearsal: vi.fn() }));
import { NewMeetingForm } from "@/components/editor/new-meeting-form";
import {
  continueTour,
  createSteps,
  editorSteps,
  endTour,
  leaveForEditor,
  markTourSeen,
  tourSeen,
} from "@/lib/meeting-tour";

const memory = () => {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
};
const form = () =>
  renderToStaticMarkup(
    h(NewMeetingForm, {
      types: [],
      series: [],
      templates: [{ id: "t", name: "Culto" }],
      teams: [{ id: "a", name: "Música" }],
    }),
  );

it("counts eight steps, or six when the date is the only question", () => {
  const full = createSteps(false);
  expect(full.map((s) => s.screen)).toEqual([
    "source",
    "when",
    "teams",
    "teams",
    "teams",
  ]);
  expect(full.map((s) => s.progress)).toEqual([
    "Recorrido: 1 de 8",
    "Recorrido: 2 de 8",
    "Recorrido: 3 de 8",
    "Recorrido: 4 de 8",
    "Recorrido: 5 de 8",
  ]);
  const short = createSteps(true);
  expect(short.map((s) => s.screen)).toEqual(["source", "when", "when"]);
  expect(short.at(-1)?.progress).toBe("Recorrido: 3 de 6");
});

it("does not count the teams when there are none to pick", () => {
  const steps = createSteps(false, false);
  expect(steps.map((s) => s.title)).not.toContain("Marcá los equipos");
  expect(steps.at(-1)?.progress).toBe("Recorrido: 4 de 7");
});

it("points only at things the form draws", () => {
  const html = form();
  expect(html).toContain('data-tour="when-next"');
  for (const name of [
    "date-time-row",
    "team-fieldset",
    'name="title"',
    "create-bar",
  ])
    expect(html).toContain(name);
});

it("never creates the meeting from a button of the tour", () => {
  for (const steps of [createSteps(false), createSteps(true)]) {
    expect(steps.at(-1)?.byHand).toBe(true);
    expect(steps.at(-1)?.press).toBeUndefined();
  }
});

it("is offered once per device, and not when storage is blocked", () => {
  const storage = memory();
  expect(tourSeen(() => storage)).toBe(false);
  markTourSeen(() => storage);
  expect(tourSeen(() => storage)).toBe(true);
  // The browser throws on reading the property, not on using the storage.
  const blocked = () => {
    throw new Error("SecurityError");
  };
  expect(tourSeen(blocked)).toBe(true);
  expect(continueTour(blocked)).toBeNull();
  expect(() => {
    markTourSeen(blocked);
    leaveForEditor(blocked, 5);
    endTour(blocked);
  }).not.toThrow();
});

it("goes on in the editor only after creating from the tour", () => {
  const storage = memory();
  expect(continueTour(() => storage)).toBeNull();
  leaveForEditor(() => storage, 5);
  expect(continueTour(() => storage)).toBe(5);
  endTour(() => storage);
  expect(continueTour(() => storage)).toBeNull();
  storage.setItem("crono:meeting-tour", "99");
  expect(continueTour(() => storage)).toBeNull();
});

it("can always be opened from «Cómo funciona»", () => {
  expect(form().split("<details").at(-1)).toContain("Mostrarme paso a paso");
});

it("ends on «Publicar», or on «Enviar a revisión» for who cannot publish", () => {
  const last = editorSteps(5).filter((s) => s.progress === "Recorrido: 8 de 8");
  expect(last.map((s) => s.target[0])).toEqual([
    '[data-tour="publish"]',
    '[data-tour="review"]',
  ]);
});
