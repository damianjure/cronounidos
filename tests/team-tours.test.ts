import { expect, it } from "vitest";
import {
  endTour,
  leaveTour,
  markTourSeen,
  tourLeft,
  tourSeen,
} from "@/lib/meeting-tour";
import { myTeamSteps, newTeamSteps, openTeamSteps } from "@/lib/team-tours";

const memory = () => {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
};
const blocked = () => {
  throw new Error("SecurityError");
};

it("«Cargar equipos» counts six steps, or four when nobody was added", () => {
  const all = [...newTeamSteps, ...openTeamSteps(true)];
  expect(all.map((s) => s.progress)).toEqual(
    [1, 2, 3, 4, 5, 6].map((n) => `Recorrido: ${n} de 6`),
  );
  const alone = openTeamSteps(false);
  expect(alone.map((s) => s.progress)).toEqual(["Recorrido: 4 de 4"]);
});

it("the steps that save have no «Siguiente» of their own", () => {
  expect(newTeamSteps.filter((s) => s.byHand).map((s) => s.title)).toEqual([
    "Creá el equipo",
    "Guardalo",
    "Elegí a las personas",
  ]);
});

it("the words of every step stay short", () => {
  for (const s of [...newTeamSteps, ...openTeamSteps(true), ...myTeamSteps]) {
    expect(s.title.length, s.title).toBeLessThanOrEqual(30);
    expect(s.text.length, s.text).toBeLessThanOrEqual(70);
  }
});

it("each tour is offered and remembered on its own", () => {
  const store = memory();
  markTourSeen(() => store, "teams");
  expect(tourSeen(() => store, "teams")).toBe(true);
  expect(tourSeen(() => store, "my-team")).toBe(false);
  expect(tourSeen(() => store)).toBe(false);
  leaveTour(() => store, "teams");
  endTour(() => store);
  expect(tourLeft(() => store, "teams")).toBe(true);
  endTour(() => store, "teams");
  expect(tourLeft(() => store, "teams")).toBe(false);
});

it("a browser that blocks the storage neither offers nor breaks", () => {
  expect(tourSeen(blocked, "teams")).toBe(true);
  expect(tourLeft(blocked, "teams")).toBe(false);
  expect(() => leaveTour(blocked, "teams")).not.toThrow();
  expect(() => markTourSeen(blocked, "my-team")).not.toThrow();
});
