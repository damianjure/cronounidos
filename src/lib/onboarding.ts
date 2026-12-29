export type OnboardingCounts = {
  teams: number;
  people: number;
  roles: number;
  meetings: number;
  members: number;
};
/** Steps «Tu primera reunión» already shows with their state. */
export const IN_FIRST_MEETING = new Set([
  "Cargar a las personas",
  "Definir las funciones de cada equipo",
  "Preparar la primera reunión",
]);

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
            href: "/mi-servicio?tab=disponibilidad",
            done: own.linked,
          },
        ]
      : [];
  return [
    ...link,
    {
      label: "Cargar a las personas",
      href: "/personas?view=personas",
      done: c.people > 0,
    },
    {
      label: "Definir las funciones de cada equipo",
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
      href: "/personas?view=invitaciones",
      done: c.members > 1,
    },
  ];
}

// «Primeros pasos» for accounts that are not administrators: only what is
// theirs. Each value is null when it could not be read, which leaves its step
// out (never nag on a guess). `teamMembers` is null unless the person is a
// Responsable whose area size was read.
export function personalSteps(own: {
  linked: boolean | null;
  pendingAssignments: number | null;
  pendingDates: number | null;
  teamMembers: number | null;
}) {
  return [
    ...(own.linked === null
      ? []
      : [
          {
            label: "Vincular tu cuenta a tu persona",
            href: "/mi-servicio?tab=disponibilidad",
            done: own.linked,
          },
        ]),
    ...(own.pendingAssignments === null
      ? []
      : [
          {
            label: "Responder tus asignaciones",
            href: "/bandeja?tab=responder",
            done: own.pendingAssignments === 0,
          },
        ]),
    ...(own.pendingDates === null
      ? []
      : [
          {
            label: "Responder tu disponibilidad",
            href: "/bandeja?tab=responder#disponibilidad",
            done: own.pendingDates === 0,
          },
        ]),
    ...(own.teamMembers === null
      ? []
      : [
          {
            label: "Invitar a tu equipo desde «Equipo»",
            href: "/mi-area/equipo",
            done: own.teamMembers > 1,
          },
        ]),
  ];
}
