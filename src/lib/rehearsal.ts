// V2 · etapa 5: textos y cálculos de los ensayos de equipo (sin acceso a datos).
export const INVITATION_LABEL: Record<string, string> = {
  pending: "Invitación enviada",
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
export const REHEARSAL_ERRORS: Record<string, string> = {
  Forbidden: "No tenés permiso para hacer esto con este ensayo.",
  "Already invited": "Ese equipo ya tiene una invitación vigente.",
  "Not pending": "La invitación ya fue respondida.",
  "Only pending": "Solo se puede cancelar una invitación sin respuesta.",
  "Only accepted": "Solo se puede retirar a un equipo que ya aceptó.",
  "Meeting is live":
    "No se puede retirar a un equipo mientras el ensayo está en vivo.",
  "Meeting closed": "El ensayo ya terminó o fue cancelado.",
  "Version conflict":
    "Otra persona cambió el ensayo; recargá e intentá de nuevo.",
  "Invalid team": "Elegí otro equipo.",
};
export function rehearsalError(message: string): string {
  const hit = Object.keys(REHEARSAL_ERRORS).find((k) => message.includes(k));
  return hit ? REHEARSAL_ERRORS[hit] : "No se pudo guardar. Intentá de nuevo.";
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
  "No se pudo guardar. Intentá de nuevo.",
];
export function knownRehearsalMessage(
  text: string | null | undefined,
): string | null {
  if (!text) return null;
  return [
    ...FIXED_REHEARSAL_MESSAGES,
    ...Object.values(REHEARSAL_ERRORS),
  ].includes(text)
    ? text
    : null;
}

/** CONF-4: the RPCs raise 'Forbidden' for people who may not manage the rehearsal. */
export function isForbidden(message: string | null | undefined): boolean {
  return (message ?? "").includes("Forbidden");
}
export function statusLabel(status: string): string {
  if (status === "draft") return "Borrador";
  if (status === "finished") return "Finalizado";
  if (status === "cancelled") return "Cancelado";
  return "Publicado";
}
