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
export function privacyLine(ownerTeam: string): string {
  return `Privado: lo ven ${ownerTeam} y los equipos que acepten`;
}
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
const REHEARSAL_ERRORS: [DbErrorKey, string][] = [
  ["forbidden", "No tenés permiso para hacer esto con este ensayo."],
  ["alreadyInvited", "Ese equipo ya tiene una invitación vigente."],
  ["notPending", "La invitación ya fue respondida."],
  ["onlyPending", "Solo se puede cancelar una invitación sin respuesta."],
  ["onlyAccepted", "Solo se puede retirar a un equipo que ya aceptó."],
  [
    "meetingIsLive",
    "No se puede retirar a un equipo mientras el ensayo está en vivo.",
  ],
  ["meetingClosed", "El ensayo ya terminó o fue cancelado."],
  ["versionConflict", "Otra persona cambió el ensayo; recargá y reintentá."],
  ["invalidTeam", "Elegí otro equipo."],
];
export function rehearsalError(error: DbErrorLike): string {
  const hit = REHEARSAL_ERRORS.find(([key]) => isDbError(error, key));
  return hit
    ? hit[1]
    : "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.";
}

// CONF-9: the rehearsal page used to print whatever `?ok=`/`?error=` carried, so a
// crafted link could show text in the app's own voice. Only messages the app
// itself produces are shown; anything else is dropped.
const FIXED_REHEARSAL_MESSAGES = [
  "Invitación enviada.",
  "Invitación cancelada.",
  "Equipo retirado.",
  "Confirmá el retiro para continuar.",
  "Ensayo publicado.",
  "Guardado.",
  "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
];
export function knownRehearsalMessage(
  text: string | null | undefined,
): string | null {
  if (!text) return null;
  return [
    ...FIXED_REHEARSAL_MESSAGES,
    ...REHEARSAL_ERRORS.map(([, text]) => text),
  ].includes(text)
    ? text
    : null;
}

/** CONF-4: the RPCs raise 'Forbidden' for people who may not manage the rehearsal. */
export function isForbidden(error: DbErrorLike | null | undefined): boolean {
  return isDbError(error, "forbidden");
}
export function statusLabel(status: string): string {
  if (status === "draft") return "Borrador";
  if (status === "finished") return "Finalizado";
  if (status === "cancelled") return "Cancelado";
  return "Publicado";
}
