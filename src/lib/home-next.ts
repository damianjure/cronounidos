// Home "next meeting" card: a running live session wins over the plain
// published/draft label, so Inicio never shows a meeting in progress as upcoming.
export function homeNextCard({
  status,
  liveStatus,
}: {
  status: string;
  liveStatus: string | null;
}) {
  if (liveStatus === "running")
    return { kicker: "Reunión en curso", state: "En curso", live: true };
  return {
    kicker: "Próxima reunión",
    state: status === "draft" ? "Borrador" : "Publicada",
    live: false,
  };
}
