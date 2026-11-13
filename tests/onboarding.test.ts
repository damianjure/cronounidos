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
    ["Invitar a tu equipo a Crono US", false, "/administracion"],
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
    href: "/disponibilidad",
    done: false,
  });
  expect(onboardingSteps(counts, { linked: true })[0].done).toBe(true);
  expect(todo).toHaveLength(6);
});
it("leaves the step out when it is not known whether the account is linked", () => {
  expect(onboardingSteps(counts)).toHaveLength(5);
  expect(onboardingSteps(counts, { linked: null })).toHaveLength(5);
});
