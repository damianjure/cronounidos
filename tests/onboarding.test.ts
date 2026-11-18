import { expect, it } from "vitest";
import { onboardingSteps } from "@/lib/onboarding";
it("lists the first-use steps in order with links and completion", () => {
  const steps = onboardingSteps({
    teams: 2,
    people: 0,
    roles: 0,
    meetings: 0,
    members: 1,
  });
  expect(steps.map((s) => [s.label, s.done, s.href])).toEqual([
    ["Crear los equipos", true, "/personas?view=equipos"],
    ["Cargar a las personas", false, "/personas?view=personas"],
    ["Definir los roles de cada equipo", false, "/personas?view=equipos"],
    ["Preparar la primera reunión", false, "/cronograma/nueva"],
    ["Invitar a tu equipo a Crono US", false, "/personas?view=invitaciones"],
  ]);
});
it("is complete once every step is done", () => {
  expect(
    onboardingSteps({
      teams: 1,
      people: 1,
      roles: 1,
      meetings: 1,
      members: 2,
    }).every((s) => s.done),
  ).toBe(true);
});

const counts = { teams: 1, people: 1, roles: 1, meetings: 1, members: 2 };
it("starts with linking the account, done once the account has a person", () => {
  const todo = onboardingSteps(counts, { linked: false });
  expect(todo[0]).toEqual({
    label: "Vincular tu cuenta a tu persona",
    href: "/respuestas?tab=disponibilidad",
    done: false,
  });
  expect(onboardingSteps(counts, { linked: true })[0].done).toBe(true);
  expect(todo).toHaveLength(6);
});
it("leaves the step out when it is not known whether the account is linked", () => {
  expect(onboardingSteps(counts)).toHaveLength(5);
  expect(onboardingSteps(counts, { linked: null })).toHaveLength(5);
});

import { personalSteps } from "@/lib/onboarding";
const base = {
  linked: true,
  pendingAssignments: 0,
  pendingDates: 0,
  teamMembers: null,
};
it("personal steps: nothing pending means everything is done", () => {
  expect(personalSteps(base).every((s) => s.done)).toBe(true);
});
it("personal steps: links, answers and availability, each with its own link", () => {
  const s = personalSteps({
    ...base,
    linked: false,
    pendingAssignments: 2,
    pendingDates: 1,
  });
  expect(s.map((x) => [x.label, x.done, x.href])).toEqual([
    [
      "Vincular tu cuenta a tu persona",
      false,
      "/respuestas?tab=disponibilidad",
    ],
    ["Responder tus asignaciones", false, "/respuestas?tab=confirmar"],
    ["Responder tu disponibilidad", false, "/respuestas?tab=disponibilidad"],
  ]);
});
it("personal steps: unknown data leaves the step out", () => {
  expect(
    personalSteps({
      linked: null,
      pendingAssignments: null,
      pendingDates: null,
      teamMembers: null,
    }),
  ).toEqual([]);
});
it("personal steps: a Responsable also invites the team, done with more than one member", () => {
  const one = personalSteps({ ...base, teamMembers: 1 }).at(-1);
  expect(one).toEqual({
    label: "Invitar a tu equipo desde «Equipo del área»",
    href: "/mi-area/equipo",
    done: false,
  });
  expect(personalSteps({ ...base, teamMembers: 2 }).at(-1)?.done).toBe(true);
});
