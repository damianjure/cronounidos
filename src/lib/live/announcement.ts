/** What a screen reader says when the meeting moves on. */
export function liveAnnouncement(state: {
  status: string;
  now: string | null;
  next: string | null;
  /** The part of the activity that is running, if it has parts. */
  part?: string | null;
  mine?: boolean;
}) {
  if (state.status === "finished") return "La reunión terminó.";
  if (state.status === "interrupted") return "La jornada está interrumpida.";
  if (state.status !== "running") return "";
  const now = state.now
    ? `Ahora: ${state.now}${state.part ? `, ${state.part}` : ""}${state.mine ? ", te toca" : ""}.`
    : "Entre actividades.";
  return state.next ? `${now} Sigue: ${state.next}.` : now;
}
