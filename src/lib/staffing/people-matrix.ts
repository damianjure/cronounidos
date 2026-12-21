import { z } from "zod";

// «Quién está libre» in the meeting's Personas screen (was U13, «Personas» view).
// «Libre» first: it is what the fold is opened for.
const PERSON_STATES = [
  "free",
  "pending",
  "unavailable",
  "confirmed",
  "unassigned",
] as const;
export type PersonState = (typeof PERSON_STATES)[number];

export const STATE_LABEL: Record<PersonState, string> = {
  confirmed: "Confirmado",
  pending: "Pendiente",
  unavailable: "No puede",
  free: "Libre",
  unassigned: "Sin asignar",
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

// Fixed order so the columns never reshuffle between meetings.
export function groupByState(people: MatrixPerson[]) {
  return PERSON_STATES.map((state) => ({
    state,
    label: STATE_LABEL[state],
    people: people.filter((p) => p.state === state),
  }));
}
