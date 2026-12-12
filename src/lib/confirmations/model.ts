import { z } from "zod";
import { countStatuses } from "@/lib/program/participants";
// «unsure» is «Aún no lo sé»: seen, but the person cannot tell yet. It counts as
// pending wherever a number of «what still waits» is shown.
export const confirmationStatus = z.enum([
  "pending",
  "confirmed",
  "unavailable",
  "unsure",
]);
// Third person: what whoever manages the team reads.
export const confirmationLabels = {
  pending: "Pendiente",
  confirmed: "Confirmado",
  unavailable: "No puede",
  unsure: "Aún no sabe",
} as const;
// First person: what the assigned person reads on their own card.
export const ownConfirmationLabels = {
  ...confirmationLabels,
  unsure: "Aún no lo sé",
} as const;
/** Still waiting for a firm answer: not seen yet, or seen but undecided. */
export const isWaiting = (status: keyof typeof confirmationLabels) =>
  status === "pending" || status === "unsure";
export const expectedConfirmation = z.object({
  id: z.uuid(),
  status: confirmationStatus,
  respondedAt: z.string().datetime({ offset: true }).nullable(),
});
export const confirmationRequest = z
  .object({
    meetingId: z.uuid(),
    personId: z.uuid(),
    status: confirmationStatus,
    expected: z.array(expectedConfirmation).min(1).max(100),
    // The reason is optional (owner decision 16/11/2026); only the maximum applies.
    reason: z
      .string()
      .trim()
      .max(300, "El motivo puede tener hasta 300 caracteres.")
      .optional(),
  })
  .superRefine((value, context) => {
    if (
      new Set(value.expected.map((row) => row.id.toLowerCase())).size !==
      value.expected.length
    )
      context.addIssue({
        code: "custom",
        path: ["expected"],
        message: "Hay asignaciones repetidas.",
      });
  });
export const MAX_NOTE = 300;
// The note is optional: empty clears it; only the maximum applies.
export const assignmentNoteRequest = z.object({
  assignmentId: z.uuid(),
  meetingId: z.uuid(),
  note: z
    .string()
    .trim()
    .max(MAX_NOTE, `La nota puede tener hasta ${MAX_NOTE} caracteres.`),
});
export const confirmationMeetingList = z.array(
  z.object({ id: z.uuid(), title: z.string(), date: z.string() }),
);
export const confirmationSnapshot = z.object({
  meetingId: z.uuid(),
  title: z.string(),
  date: z.string(),
  assignments: z.array(
    expectedConfirmation.extend({
      personId: z.uuid(),
      personName: z.string(),
      teamName: z.string().nullable(),
      roleName: z.string().nullable(),
      // Path of the person's photo; only present when the viewer may see the
      // name. Optional so a payload from before the migration still parses.
      avatarPath: z.string().nullable().optional(),
      activity: z.string(),
      // Optional so a payload from before the migration still parses.
      declineReason: z.string().nullable().optional(),
      // The manager's note for the assigned person, and whether the viewer may
      // write it (can assign for the team). Optional for the same reason.
      note: z.string().nullable().optional(),
      canEditNote: z.boolean().optional(),
      // Who wrote the note and when (name resolved by the database). Absent on
      // notes written before authors were kept.
      noteBy: z.string().nullable().optional(),
      noteAt: z.string().nullable().optional(),
      history: z.array(
        z.object({
          event: z.string(),
          at: z.string().datetime({ offset: true }),
          status: confirmationStatus.nullable(),
          previousStatus: confirmationStatus.nullable(),
          // Optional so a payload from before the migration still parses.
          reason: z.string().nullable().optional(),
        }),
      ),
    }),
  ),
});
export type ConfirmationRow = z.infer<
  typeof confirmationSnapshot
>["assignments"][number];
// E18 T14 (S12): the meeting post is confirmed once; specific activities are
// answered one by one. Only when a person has both kinds does the top action
// («Confirmo») cover the meeting posts alone. CONF-8: Confirmaciones and Inicio
// share this rule.
export const MEETING_POST = "Puesto de la reunión";
export const splitRows = (rows: ConfirmationRow[]) =>
  rows.some((r) => r.activity === MEETING_POST) &&
  rows.some((r) => r.activity !== MEETING_POST);
export const topActionRows = (rows: ConfirmationRow[]) =>
  splitRows(rows) ? rows.filter((r) => r.activity === MEETING_POST) : rows;
export function expectedRows(rows: ConfirmationRow[]) {
  return rows.map(({ id, status, respondedAt }) => ({
    id,
    status,
    respondedAt,
  }));
}
export function groupByPerson(rows: ConfirmationRow[]) {
  const groups = new Map<
    string,
    { personId: string; name: string; rows: ConfirmationRow[] }
  >();
  for (const row of rows) {
    const group = groups.get(row.personId) ?? {
      personId: row.personId,
      name: row.personName,
      rows: [],
    };
    group.rows.push(row);
    groups.set(row.personId, group);
  }
  return [...groups.values()];
}
export function summarize(rows: ConfirmationRow[]) {
  // Same count as every other counter of «Personas».
  const base = countStatuses(rows.map((row) => row.status));
  return {
    ...base,
    // «Aún no lo sé» is still pending; `unsure` says how many of them.
    unsure: rows.filter((row) => row.status === "unsure").length,
  };
}
// Anything not seen yet wins, then «Aún no lo sé», then a decline, so a person
// only reads as confirmed once every one of their assignments is.
export function personStatus(
  rows: ConfirmationRow[],
): ConfirmationRow["status"] {
  if (rows.some((row) => row.status === "pending")) return "pending";
  if (rows.some((row) => row.status === "unsure")) return "unsure";
  if (rows.some((row) => row.status === "unavailable")) return "unavailable";
  return "confirmed";
}
// A decline still needs follow-up (someone must cover the post), so it stays
// in the "Pendientes" view.
export function needsResponse(rows: ConfirmationRow[]) {
  return rows.some((row) => row.status !== "confirmed");
}
