import { z } from "zod";
export const confirmationStatus = z.enum([
  "pending",
  "confirmed",
  "unavailable",
]);
export const confirmationLabels = {
  pending: "Pendiente",
  confirmed: "Confirmado",
  unavailable: "No disponible",
} as const;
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
    // Declining needs a reason the leader can read (owner decision, 26/10/2026).
    reason: z.string().trim().max(300).optional(),
  })
  .superRefine((value, context) => {
    if (value.status === "unavailable" && (value.reason?.length ?? 0) < 3)
      context.addIssue({
        code: "custom",
        path: ["reason"],
        message: "Contanos el motivo (mínimo 3 caracteres).",
      });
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
      activity: z.string(),
      // Optional so a payload from before the migration still parses.
      declineReason: z.string().nullable().optional(),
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
  const count = (status: ConfirmationRow["status"]) =>
    rows.filter((row) => row.status === status).length;
  return {
    total: rows.length,
    confirmed: count("confirmed"),
    pending: count("pending"),
    unavailable: count("unavailable"),
  };
}
// Anything still pending wins, then a decline, so a person only reads as
// confirmed once every one of their assignments is.
export function personStatus(
  rows: ConfirmationRow[],
): ConfirmationRow["status"] {
  if (rows.some((row) => row.status === "pending")) return "pending";
  if (rows.some((row) => row.status === "unavailable")) return "unavailable";
  return "confirmed";
}
// A decline still needs follow-up (someone must cover the post), so it stays
// in the "Pendientes" view.
export function needsResponse(rows: ConfirmationRow[]) {
  return rows.some((row) => row.status !== "confirmed");
}
