// Which notice emails a person can switch off (Mi cuenta › Notificaciones).
// Muting stops only the email: the in-app notice stays. Keys match the
// database (`private.mail_preferences`).
const MAIL_KINDS = [
  "assigned",
  "schedule_changed",
  "removed",
  "meeting_cancelled",
  "availability_asked",
  "feedback_requested",
  "planner_unavailable_response",
  "meeting_reminder",
  "assignment_no_answer",
  "invitation_expired",
  "request",
  "days",
  "week",
  "team_published",
  "review",
] as const;
export type MailKind = (typeof MAIL_KINDS)[number];

const isMailKind = (v: unknown): v is MailKind =>
  typeof v === "string" && (MAIL_KINDS as readonly string[]).includes(v);

type MailOption = { kind: MailKind; label: string };
export type MailGroup = { title: string; options: MailOption[] };

/** The groups a person sees; the Responsable group only for Responsables. */
export function mailGroups(responsibleOf: string[]): MailGroup[] {
  const groups: MailGroup[] = [
    {
      title: "Mis tareas",
      options: [
        { kind: "assigned", label: "Te asignaron" },
        { kind: "schedule_changed", label: "Cambió el día o la hora" },
        { kind: "removed", label: "Te sacaron de una tarea" },
        { kind: "meeting_cancelled", label: "Se canceló una reunión" },
        { kind: "meeting_reminder", label: "Recordatorio del día anterior" },
        { kind: "week", label: "Resumen de los lunes" },
      ],
    },
    {
      title: "Preguntas",
      options: [
        { kind: "availability_asked", label: "¿Podés tal día?" },
        { kind: "feedback_requested", label: "Te piden tu opinión" },
        { kind: "assignment_no_answer", label: "Te falta responder" },
        { kind: "request", label: "Un pedido que espera tu respuesta" },
        { kind: "days", label: "¿Qué días podés servir?" },
        { kind: "review", label: "Un programa para revisar" },
      ],
    },
    {
      title: "Invitaciones",
      options: [
        { kind: "invitation_expired", label: "Venció una invitación tuya" },
      ],
    },
  ];
  if (responsibleOf.length > 0)
    groups.push({
      title: `Como Responsable de ${responsibleOf.length === 1 ? responsibleOf[0] : "equipo"}`,
      options: [
        { kind: "planner_unavailable_response", label: "Alguien no puede" },
        {
          kind: "team_published",
          label: "Se publicó una reunión con tu equipo",
        },
      ],
    });
  return groups;
}

/** «Correos: N de M · Tareas HH:00», counting only the options the person sees. */
export function mailSummary(
  muted: string[],
  responsibleOf: string[],
  hour: number,
) {
  const shown = mailGroups(responsibleOf).flatMap((g) => g.options);
  const on = shown.filter((o) => !muted.includes(o.kind)).length;
  return `Correos: ${on} de ${shown.length} · Tareas ${String(hour).padStart(2, "0")}:00`;
}

/** What to store: every shown option left unchecked, plus what they cannot see. */
export function mutedFromChecked(
  shown: string[],
  checked: string[],
  previouslyMuted: string[],
) {
  const seen = shown.filter(isMailKind);
  const hidden = previouslyMuted.filter(
    (k) => isMailKind(k) && !seen.includes(k),
  );
  return [...seen.filter((k) => !checked.includes(k)), ...hidden];
}
