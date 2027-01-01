import { isDbError, type DbErrorKey, type DbErrorLike } from "@/lib/db-errors";
// V2 · etapa 5: textos y cálculos de los ensayos de equipo (sin acceso a datos).

/**
 * Plan 4.3 (DECISIONS 25/11/2026, «Ensayos unificados con la reunión»): un
 * ensayo se ve como cualquier reunión, con la etiqueta del equipo que lo posee.
 */
export function rehearsalLabel(teamName: string): string {
  return `Reunión · ${teamName}`;
}
/** El nombre que propone el alta: el mismo que la etiqueta, en palabras. */
export function rehearsalTitle(teamName: string): string {
  return `Reunión de ${teamName}`;
}
/**
 * Respuestas de las acciones del ensayo dentro de la reunión («Personas»). Solo
 * se muestra lo que la app produce: la URL lleva un código, nunca texto libre
 * (misma regla que CONF-9 en la pantalla vieja).
 */
const REHEARSAL_PAGE_MESSAGES: Record<string, { ok: boolean; text: string }> = {
  invitacion: { ok: true, text: "Invitación enviada." },
  cancelada: { ok: true, text: "Invitación cancelada." },
  retirada: { ok: true, text: "Equipo retirado." },
  confirmar: {
    ok: false,
    text: "Confirmá el retiro para continuar.",
  },
  permiso: {
    ok: false,
    text: "No tenés permiso para hacer esto con este ensayo.",
  },
  repetida: { ok: false, text: "Ese equipo ya tiene una invitación vigente." },
  sindestinatario: {
    ok: false,
    text: "En ese equipo nadie puede responder todavía: no se envió. Avisales por fuera de la app o elegí otro equipo.",
  },
  respondida: { ok: false, text: "La invitación ya fue respondida." },
  pendiente: {
    ok: false,
    text: "Solo se puede cancelar una invitación sin respuesta.",
  },
  soloaceptada: {
    ok: false,
    text: "Solo se puede retirar a un equipo que ya aceptó.",
  },
  envivo: {
    ok: false,
    text: "No se puede retirar a un equipo mientras el ensayo está en vivo.",
  },
  cerrado: { ok: false, text: "El ensayo ya terminó o fue cancelado." },
  error: { ok: false, text: "No se pudo completar la acción." },
};
export function rehearsalPageMessage(code: string | null | undefined) {
  return code ? (REHEARSAL_PAGE_MESSAGES[code] ?? null) : null;
}
/** Error de la base → código estable para la pantalla. */
const REHEARSAL_ERROR_CODES: [DbErrorKey, string][] = [
  ["forbidden", "permiso"],
  ["alreadyInvited", "repetida"],
  ["teamCannotAnswer", "sindestinatario"],
  ["notPending", "respondida"],
  ["onlyPending", "pendiente"],
  ["onlyAccepted", "soloaceptada"],
  ["meetingIsLive", "envivo"],
  ["meetingClosed", "cerrado"],
];
export function rehearsalErrorCode(error: DbErrorLike | null | undefined) {
  const hit = REHEARSAL_ERROR_CODES.find(([key]) => isDbError(error, key));
  return hit ? hit[1] : "error";
}
export const INVITATION_LABEL: Record<string, string> = {
  pending: "Invitación enviada",
  again: "Falta que confirme la fecha nueva",
  accepted: "Aceptó",
  rejected: "Rechazó",
  cancelled: "Cancelada",
  withdrawn: "Retirado",
};
// «20:00» + duraciones → horario de cada bloque y hora de cierre.
export function programTimes(
  startLocalTime: string,
  durationsSeconds: number[],
): { starts: string[]; end: string } {
  const [h, m] = startLocalTime.split(":").map((x) => Number.parseInt(x, 10));
  let minutes = (h || 0) * 60 + (m || 0);
  const fmt = (t: number) =>
    `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
  const starts = durationsSeconds.map((d) => {
    const s = fmt(minutes);
    minutes += Math.round(d / 60);
    return s;
  });
  return { starts, end: fmt(minutes) };
}
export function statusLabel(status: string): string {
  if (status === "draft") return "Borrador";
  if (status === "finished") return "Finalizado";
  if (status === "cancelled") return "Cancelado";
  return "Publicado";
}
