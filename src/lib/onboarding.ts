export type OnboardingCounts = {
  teams: number;
  people: number;
  roles: number;
  meetings: number;
  members: number;
};
// First-use checklist for administrators, in the order the app needs it.
// `linked` is whether the account already has its directory person; null or
// absent (not read) leaves the step out instead of nagging on a guess.
export function onboardingSteps(
  c: OnboardingCounts,
  own: { linked?: boolean | null } = {},
) {
  const link =
    typeof own.linked === "boolean"
      ? [
          {
            label: "Vincular tu cuenta a tu persona",
            href: "/disponibilidad",
            done: own.linked,
          },
        ]
      : [];
  return [
    ...link,
    {
      label: "Crear los equipos",
      href: "/personas?view=equipos",
      done: c.teams > 0,
    },
    {
      label: "Cargar a las personas",
      href: "/personas?view=personas",
      done: c.people > 0,
    },
    {
      label: "Definir los roles de cada equipo",
      href: "/personas?view=equipos",
      done: c.roles > 0,
    },
    {
      label: "Preparar la primera reunión",
      href: "/cronograma/nueva",
      done: c.meetings > 0,
    },
    {
      label: "Invitar a tu equipo a Crono US",
      href: "/administracion",
      done: c.members > 1,
    },
  ];
}
