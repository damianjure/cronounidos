import { expect, it } from "vitest";
import { firstMeetingCard, nextSunday } from "@/lib/first-meeting";

const empty = {
  roles: { count: 0, teams: 0 },
  lockedTeams: [],
  canEditRoles: true,
  people: 1,
  canAddPeople: true,
  draft: null,
  date: "2026-12-20",
};

it("proposes the next Sunday, never today", () => {
  expect(nextSunday("2026-12-13")).toBe("2026-12-20");
  expect(nextSunday("2026-12-19")).toBe("2026-12-20");
});

it("starts with the roles and moves on as steps get done", () => {
  expect(firstMeetingCard(empty).action.label).toBe("Cargar las funciones");
  const roles = { count: 8, teams: 4 };
  expect(firstMeetingCard({ ...empty, roles }).action.label).toBe(
    "Cargar personas",
  );
  expect(firstMeetingCard({ ...empty, roles, people: 12 }).action).toEqual({
    label: "Armar la reunión",
    href: "/cronograma/nueva?date=2026-12-20&volver=inicio",
  });
  const draft = { id: "m", activities: 6, positions: 8 };
  const done = firstMeetingCard({ ...empty, roles, people: 12, draft });
  expect(done.action.label).toBe("Seguir armando");
  expect(done.steps.map((s) => s.done)).toEqual([true, true, true, false]);
});

it("says who loads the roles this person cannot", () => {
  const card = firstMeetingCard({
    ...empty,
    canEditRoles: false,
    lockedTeams: ["Música", "Sonido"],
  });
  expect(card.steps[0]!.detail).toBe(
    "Música y Sonido: las carga Admin o su responsable",
  );
  expect(card.action.label).toBe("Cargar personas");
});

it("leaves out a step it could not read", () => {
  const card = firstMeetingCard({ ...empty, roles: null, people: null });
  expect(card.steps.map((s) => s.name)).toEqual(["Reunión", "Publicar"]);
});
