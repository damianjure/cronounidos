import { z } from "zod";
const choice = z.object({ id: z.uuid(), name: z.string() });
// The Puestos page only knows three statuses. «Aún no lo sé» (`unsure`) is an
// answer still waiting, so here it reads as pending until that page shows it.
const waiting = (value: unknown) => (value === "unsure" ? "pending" : value);
const status = z.preprocess(
  waiting,
  z.enum(["pending", "confirmed", "unavailable"]),
);
export const staffing = z.object({
  meetingId: z.uuid(),
  title: z.string(),
  version: z.number().int(),
  closed: z.boolean(),
  teams: z.array(
    choice.extend({
      configure: z.boolean(),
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
            })
            .nullable(),
          history: z.array(
            z.object({ personName: z.string(), status, replaced: z.boolean() }),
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
export const staffRequest = z.object({
  meetingId: z.uuid(),
  version: z.coerce.number().int().positive(),
  positionId: z.uuid(),
  personId: z.uuid(),
  expected: z.uuid().nullable(),
  status: status.nullable(),
  respondedAt: z.iso.datetime({ offset: true }).nullable(),
  ack: z.literal("yes"),
});
export const conflicts = z.array(
  z.object({
    fingerprint: z.string().regex(/^[a-f0-9]{32}$/),
    personName: z.string(),
    startsAt: z.string(),
    endsAt: z.string(),
    description: z.string(),
    canExcept: z.boolean(),
    justification: z.string().nullable(),
  }),
);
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
    status: z.preprocess(
      waiting,
      z.enum(["pending", "confirmed", "unavailable"]),
    ),
  }),
);

// What the Puestos page says for each error code. The forms with free text get
// the same sentence in their own state, so what was typed is not lost.
export const staffingMessages: Record<string, string> = {
  conflicto:
    "La reunión cambió. Revisá los datos actualizados antes de reintentar.",
  disponibilidad:
    "Esa persona marcó que no está disponible ese día. Elegila de nuevo y escribí el motivo para asignarla igual.",
  motivo: "El motivo debe tener entre 3 y 300 caracteres.",
  justificacion:
    "El motivo de la excepción debe tener entre 10 y 2000 caracteres, sin contar espacios al principio ni al final.",
  confirmar: "Marcá la casilla de confirmación antes de guardar el cambio.",
  reemplazo:
    "El pedido de reemplazo cambió mientras lo mirabas. Revisá su estado actual.",
  envivo:
    "El reemplazo en vivo solo se puede pedir mientras la reunión está en curso.",
  datos:
    "Faltan datos o no son válidos. Revisá el formulario y volvé a intentar.",
  guardar: "No se pudo guardar. Revisá permisos y pertenencia al equipo.",
};
