import { z } from "zod";

// U13 · «Personas» view of the matrix, next to «Puestos».
export const PERSON_STATES = [
  "confirmed",
  "pending",
  "unavailable",
  "free",
  "unassigned",
] as const;
export type PersonState = (typeof PERSON_STATES)[number];

export const STATE_LABEL: Record<PersonState, string> = {
  confirmed: "Confirmó",
  pending: "Asignado sin responder",
  unavailable: "No disponible",
  free: "Libre",
  unassigned: "No asignado",
};

export const peopleMatrix = z.array(
  z.object({
    personId: z.uuid(),
    name: z.string(),
    teams: z.array(z.string()),
    state: z.enum(PERSON_STATES),
  }),
);
export type MatrixPerson = z.infer<typeof peopleMatrix>[number];

export const availablePeople = z.array(
  z.object({ personId: z.uuid(), name: z.string(), busy: z.boolean() }),
);
export type AvailablePerson = z.infer<typeof availablePeople>[number];

// Fixed order so the columns never reshuffle between meetings.
export function groupByState(people: MatrixPerson[]) {
  return PERSON_STATES.map((state) => ({
    state,
    label: STATE_LABEL[state],
    people: people.filter((p) => p.state === state),
  }));
}

// A30: tapping an EMPTY position lists who can take it. «No disponible» never
// appears (the server already excludes them; this guards a stale list), and
// people already placed elsewhere in the meeting come last, flagged (A08).
export function candidatesFor(
  list: AvailablePerson[],
  unavailable: ReadonlySet<string> = new Set(),
  // V2 · etapa 4: quienes dijeron «puedo» para esa fecha van primero.
  available: ReadonlySet<string> = new Set(),
) {
  return list
    .filter((p) => !unavailable.has(p.personId))
    .sort(
      (a, b) =>
        Number(a.busy) - Number(b.busy) ||
        Number(available.has(b.personId)) -
          Number(available.has(a.personId)) ||
        a.name.localeCompare(b.name, "es"),
    );
}
