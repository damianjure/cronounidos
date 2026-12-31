import { z } from "zod";

const list = z.array(
  z.object({
    kind: z.string(),
    status: z.enum(["failed", "review"]),
    reason: z.string().nullable(),
    person: z.string().nullable(),
    at: z.string(),
  }),
);
export type MailProblem = z.infer<typeof list>[number];

type Client = {
  rpc: (
    fn: "mail_problems",
    args: { p_org: string },
  ) => PromiseLike<{ data: unknown; error: unknown }>;
};

/** Admin only (the database refuses anyone else); null when it cannot be read. */
export async function loadMailProblems(client: Client, orgId: string) {
  try {
    const { data, error } = await client.rpc("mail_problems", { p_org: orgId });
    const parsed = error ? null : list.safeParse(data);
    return parsed?.success ? parsed.data : null;
  } catch {
    return null;
  }
}

const kinds: Record<string, string> = {
  feedback: "Te piden tu opinión",
  assigned: "Te asignaron",
  schedule_changed: "Cambió el horario",
  removed: "Ya no estás en un puesto",
  planner_unavailable_response: "Alguien se bajó",
  meeting_cancelled: "Se canceló una reunión",
  availability_asked: "¿Podés tal día?",
  account_approved: "Cuenta aprobada",
  google_identity: "Google conectado o desconectado",
  meeting_reminder: "Recordatorio de la víspera",
  assignment_no_answer: "Falta tu respuesta",
  invitation_expiring: "Tu invitación vence",
  invitation_expired: "Venció una invitación",
  request: "Pedido",
  days: "Días que podés servir",
  week: "Tu semana",
  team_published: "Se publicó una reunión",
  review: "Programa para revisar o revisado",
  team_pending: "Puestos sin resolver",
  team_cancelled: "Se canceló una reunión del equipo",
  team_left_posts: "Alguien dejó el equipo",
};

// The two older queues name the same outcome in their own way.
const reasons: Record<string, string> = {
  rejected: "el proveedor lo rechazó",
  provider_rejected: "el proveedor lo rechazó",
  invalid_recipient: "la dirección no sirve",
  configuration_changed: "cambió el remitente antes de salir",
  identity_changed: "la persona cambió su correo antes de salir",
  uncertain: "no se sabe si salió",
  transport_uncertain: "no se sabe si salió",
  invalid_response: "no se sabe si salió",
  retry: "el proveedor no respondió a tiempo",
  provider_retry: "el proveedor no respondió a tiempo",
  expired_window: "se agotaron los intentos",
  content_error: "no se pudo armar el texto",
  muted_by_user: "la persona apagó esos correos",
  no_longer_valid: "ya no hacía falta",
  request_answered: "ya no hacía falta",
  replaced: "lo reemplazó uno más nuevo",
  superseded: "lo reemplazó uno más nuevo",
};

/** A kind or reason newer than this list still shows, without its code. */
export function mailProblemText(problem: MailProblem) {
  const state = problem.status === "failed" ? "Fallido" : "En revisión";
  const reason = problem.reason && reasons[problem.reason];
  return {
    what: kinds[problem.kind] ?? "Otro correo",
    who: problem.person ?? "—",
    why: reason ? `${state}: ${reason}` : state,
  };
}
