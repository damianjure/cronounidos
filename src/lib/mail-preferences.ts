// The three switches of Mi cuenta › Notificaciones (owner decision,
// 21/12/2026). Turning one off stops only the email: the in-app notice stays.
// The keys match the database, which says what kind belongs to which switch
// (`private.mail_topic`).
export const MAIL_TOPICS = [
  {
    key: "topic_mine",
    label: "Lo que me toca",
    detail: "Asignaciones, cambios y el recordatorio del día anterior.",
  },
  {
    key: "topic_asks",
    label: "Pedidos y respuestas",
    detail: "Lo que espera tu respuesta y lo que te contestan.",
  },
  {
    key: "topic_summary",
    label: "Resúmenes",
    detail: "Tu semana, los lunes.",
  },
] as const;

/** «Correos: N de 3 · Tareas HH:00». */
export function mailSummary(muted: string[], hour: number) {
  const on = MAIL_TOPICS.filter((t) => !muted.includes(t.key)).length;
  return `Correos: ${on} de ${MAIL_TOPICS.length} · Tareas ${String(hour).padStart(2, "0")}:00`;
}

/**
 * What to store: the switches left off. Null when the form did not bring the
 * three switches (a tab from before this screen), so nothing is turned off by
 * mistake.
 */
export function mutedFromChecked(shown: string[], checked: string[]) {
  if (!MAIL_TOPICS.every((t) => shown.includes(t.key))) return null;
  return MAIL_TOPICS.map((t) => t.key).filter((k) => !checked.includes(k));
}
