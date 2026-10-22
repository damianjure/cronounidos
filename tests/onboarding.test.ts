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
