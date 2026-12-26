import { z } from "zod";
const choice = z.object({ id: z.uuid(), name: z.string() });
// «Aún no lo sé» (`unsure`) is an answer still waiting: it reads «Aún no sabe»
// and counts as pending, but it is its own status (the stale-answer check when
// replacing a person compares the real one).
const status = z.enum(["pending", "confirmed", "unavailable", "unsure"]);
// «unavailable» also frees the posts of someone taken out of the team: nobody
// answered «no puede» there. Optional: a payload from before still parses.
const leftTeam = z.boolean().optional();
/** Why a post is open again: «Ana no puede» or «Ana dejó el equipo». */
export const steppedAwayText = (name: string, left?: boolean) =>
  `${name} ${left ? "dejó el equipo" : "no puede"}`;
export const staffing = z.object({
  meetingId: z.uuid(),
  title: z.string(),
  version: z.number().int(),
  closed: z.boolean(),
  teams: z.array(
    choice.extend({
      configure: z.boolean(),
      // Whether the caller may assign people to this team's posts (a team with a
      // Responsable picks its own people). Optional for payloads from before.
      canAssign: z.boolean().optional(),
      roles: z.array(choice),
      people: z.array(choice),
      positions: z.array(
        z.object({
          id: z.uuid(),
          role: z.string(),
          priority: z.enum(["critical", "required", "optional"]),
          index: z.number().int(),
          assignment: z
            .object({
              id: z.uuid(),
              personId: z.uuid(),
              personName: z.string(),
              status,
              respondedAt: z.string().nullable(),
              leftTeam,
              // The manager's note; only whoever can assign for the team reads it.
              note: z.string().nullable().optional(),
            })
            .nullable(),
          history: z.array(
            z.object({
              personName: z.string(),
              status,
              leftTeam,
              replaced: z.boolean(),
              // Taken off the post, which was left empty: it wins over
              // `replaced`, also true then (optional: a payload
              // from before the migration still parses).
              released: z.boolean().optional(),
              // Who took the place (optional: a payload from before the migration
              // still parses, and then the row only says «Reemplazado»).
              replacementPersonId: z.string().nullable().optional(),
              replacementName: z.string().nullable().optional(),
            }),
          ),
        }),
      ),
    }),
  ),
});
export const configureRequest = z.object({
  meetingId: z.uuid(),
  version: z.coerce.number().int().positive(),
  teamId: z.uuid(),
  roleId: z.uuid(),
  priority: z.enum(["critical", "required", "optional"]),
  quantity: z.coerce.number().int().min(1).max(20),
});
export const requestPositionRequest = z.object({
  meetingId: z.uuid(),
  version: z.coerce.number().int().positive(),
  teamId: z.uuid(),
  roleId: z.uuid(),
  roleName: z.string().trim().min(1).max(120),
  teamName: z.string().trim().min(1).max(120),
});
export const staffRequest = z.object({
  meetingId: z.uuid(),
  version: z.coerce.number().int().positive(),
  positionId: z.uuid(),
  personId: z.uuid(),
  expected: z.uuid().nullable(),
  status: status.nullable(),
  respondedAt: z.iso.datetime({ offset: true }).nullable(),
  // Names of the post, to find the request that asked for it.
  roleName: z.string().optional(),
  teamName: z.string().optional(),
  ack: z.literal("yes"),
});
export const releaseRequest = staffRequest
  .pick({
    meetingId: true,
    version: true,
    positionId: true,
    status: true,
    respondedAt: true,
  })
  .extend({ expected: z.uuid() });
export const conflicts = z.array(
  z.object({
    fingerprint: z.string().regex(/^[a-f0-9]{32}$/),
    personName: z.string(),
    startsAt: z.string(),
    endsAt: z.string(),
    description: z.string(),
    canExcept: z.boolean(),
    justification: z.string().nullable(),
    // Optional: a database that predates the migration does not send them.
    personId: z.uuid().optional(),
    // Null when the overlap is inside this meeting; title and time are null
    // when the person looking cannot see that other side.
    otherMeeting: z
      .object({ title: z.string().nullable(), startsAt: z.string().nullable() })
      .nullish(),
  }),
);
export type Overlap = z.infer<typeof conflicts>[number];
export const exceptionRequest = z.object({
  meetingId: z.uuid(),
  fingerprint: z.string().regex(/^[a-f0-9]{32}$/),
  reason: z.string().trim().min(10).max(2000),
});
export const blockStaffing = z.array(
  z.object({
    id: z.uuid(),
    personId: z.uuid(),
    personName: z.string(),
    teamId: z.uuid().nullable(),
    roleName: z.string(),
    status,
    leftTeam,
    note: z.string().nullable().optional(),
    // Draft replacement not published yet: who the published version still
    // names. Optional: a database that predates the migration does not send it.
    replaces: z
      .array(z.object({ id: z.uuid(), personName: z.string() }))
      .optional(),
  }),
);

// What the Puestos page says for each error code. The forms with free text get
// the same sentence in their own state, so what was typed is not lost.
export const staffingMessages: Record<string, string> = {
  conflicto:
    "La reunión cambió. Revisá los datos actualizados antes de reintentar.",
  disponibilidad:
    "No está disponible ese día. Para asignar igual, escribí el motivo.",
  motivo: "El motivo debe tener entre 3 y 300 caracteres.",
  justificacion: "El motivo va de 10 a 2000 caracteres.",
  confirmar: "Marcá la casilla de confirmación antes de guardar el cambio.",
  reemplazo:
    "El pedido de reemplazo cambió mientras lo mirabas. Revisá su estado actual.",
  envivo:
    "El reemplazo en vivo solo se puede pedir mientras la reunión está en curso.",
  datos: "Faltan datos o no son válidos. Revisá el formulario y reintentá.",
  nota: "La nota no se guardó: puede tener hasta 300 caracteres y la escribe quien asigna para el equipo.",
  cerrada: "La reunión está cerrada: ya no se puede dejar una nota.",
  notaAsignacion:
    "La persona quedó asignada, pero la nota no se guardó. Probá dejarla desde el puesto.",
  lugar:
    "Ya tenés un lugar en este equipo para la reunión. Liberalo antes de cambiar la respuesta.",
  guardar: "No se pudo guardar. Revisá permisos y pertenencia al equipo.",
};
