import { z } from "zod";

export const participantRow = z.object({
  id: z.uuid(),
  blockKey: z.uuid(),
  kind: z.enum(["person", "group"]),
  label: z.string(),
  function: z.string(),
  personId: z.uuid().nullable(),
  personName: z.string().nullable(),
  hasAccount: z.boolean().nullable(),
  referentName: z.string().nullable(),
  status: z.enum(["pending", "confirmed", "unavailable"]),
  version: z.number().int().positive(),
  canRemove: z.boolean(),
  history: z.array(
    z.object({
      event: z.enum(["baseline", "created", "responded", "removed"]),
      at: z.string(),
      status: z.enum(["pending", "confirmed", "unavailable"]).nullable(),
      previousStatus: z
        .enum(["pending", "confirmed", "unavailable"])
        .nullable(),
      note: z.string().nullable(),
    }),
  ),
  note: z.string().nullable(),
  confirmedBy: z.string().nullable(),
  canConfirm: z.boolean(),
});
export type ParticipantRow = z.infer<typeof participantRow>;
export const participantRows = z.array(participantRow);
export const groupRows = z.array(
  z.object({
    id: z.uuid(),
    name: z.string(),
    referentName: z.string().nullable(),
  }),
);

export const STATUS_LABEL = {
  pending: "Pendiente",
  confirmed: "Confirmado",
  unavailable: "No puede",
} as const;

export const addParticipantInput = z
  .object({
    meetingId: z.uuid(),
    blockKey: z.uuid(),
    personId: z.uuid().optional(),
    groupId: z.uuid().optional(),
    function: z.string().trim().max(80).default(""),
    unavailableReason: z
      .string()
      .trim()
      .max(300)
      .refine((v) => v.length === 0 || v.length >= 3)
      .default(""),
  })
  .refine((v) => !!v.personId !== !!v.groupId, { path: ["personId"] })
  .refine((v) => !!v.groupId || v.function.length > 0, { path: ["function"] });

export const confirmParticipantInput = z.object({
  meetingId: z.uuid(),
  participantId: z.uuid(),
  expectedVersion: z.coerce.number().int().positive(),
  status: z.enum(["confirmed", "unavailable", "pending"]),
  note: z.string().trim().max(200).default(""),
});

export const removeParticipantInput = confirmParticipantInput.pick({
  meetingId: true,
  participantId: true,
  expectedVersion: true,
});

export const createGroupInput = z.object({
  meetingId: z.uuid(),
  name: z.string().trim().min(1).max(80),
  referentId: z.uuid().optional(),
});

// Form fields arrive as "" when untouched.
export function cleanForm(form: FormData) {
  return Object.fromEntries(
    [...form.entries()].filter(([, v]) => typeof v === "string" && v !== ""),
  );
}

type Counted = "pending" | "confirmed" | "unavailable" | "unsure";

/**
 * The one count of «Personas»: confirmados, pendientes («Aún no lo sé» is still
 * pending) and no pueden. Every counter of the screen (participants, answers,
 * activity leaders) goes through here so none contradicts another.
 */
export function countStatuses(statuses: Counted[]) {
  const count = (...wanted: Counted[]) =>
    statuses.filter((status) => wanted.includes(status)).length;
  return {
    total: statuses.length,
    confirmed: count("confirmed"),
    pending: count("pending", "unsure"),
    unavailable: count("unavailable"),
  };
}

/** The words of a closed row: «3 pendientes · 1 no puede», or «todos confirmados». */
export function countsState(
  counts: ReturnType<typeof countStatuses>,
  empty: string,
) {
  if (!counts.total) return empty;
  if (counts.confirmed === counts.total) return "todos confirmados";
  const parts: string[] = [];
  if (counts.pending)
    parts.push(
      `${counts.pending} ${counts.pending === 1 ? "pendiente" : "pendientes"}`,
    );
  if (counts.unavailable)
    parts.push(
      `${counts.unavailable} ${counts.unavailable === 1 ? "no puede" : "no pueden"}`,
    );
  return parts.join(" · ");
}

// One position per participant or group, whatever the size of the group.
export function participantCoverage(rows: Pick<ParticipantRow, "status">[]) {
  const { total, confirmed, pending, unavailable } = countStatuses(
    rows.map((r) => r.status),
  );
  return { total, confirmed, pending, unavailable };
}
