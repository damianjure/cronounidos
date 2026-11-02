// Presentation hints only: never restrict configurable types or change their schema.
export function searchText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es")
    .trim();
}
export function blockPresentation(name: string) {
  const text = searchText(name);
  if (/cancion|alabanza|adoracion|musica/.test(text))
    return {
      kind: "music",
      description: "Repertorio y responsables musicales",
    } as const;
  if (/mensaje|predicacion|ensenanza/.test(text))
    return {
      kind: "message",
      description: "Mensaje, notas y recursos de la enseñanza",
    } as const;
  if (/anuncio|comunicado/.test(text))
    return {
      kind: "announcement",
      description: "Comunicados y recursos del encuentro",
    } as const;
  if (/sonido|audio|tecnic/.test(text))
    return {
      kind: "audio",
      description: "Preparación y coordinación técnica",
    } as const;
  return {
    kind: "activity",
    description: "Actividad con duración, equipo y detalles propios",
  } as const;
}
const displayDate = (isoDate: string) => isoDate.split("-").reverse().join("/");
// One-line schedule plus independent publication and edit states for headings.
export function editorHeadingSummary({
  date,
  startLocalTime,
  endLabel,
  endDate,
  totalMinutes,
  published,
  busy,
  dirty,
}: {
  date: string;
  startLocalTime: string;
  endLabel: string;
  endDate: string;
  totalMinutes: number;
  published: boolean;
  busy: boolean;
  dirty: boolean;
}) {
  const minutes = new Intl.NumberFormat("es-AR", {
    maximumFractionDigits: 2,
  }).format(totalMinutes);
  const otherDay =
    endDate && endDate !== date ? ` (${displayDate(endDate)})` : "";
  return {
    schedule:
      totalMinutes > 0
        ? `${displayDate(date)} · ${startLocalTime}–${endLabel}${otherDay} · ${minutes} min`
        : `${displayDate(date)} · ${startLocalTime} · sin actividades`,
    // The draft is always what is edited; the pill says whether a published
    // version exists alongside it, the note says what publishing affects.
    draftBadge: published
      ? "Borrador · hay versión publicada"
      : "Borrador · sin publicar",
    publication: published
      ? "La versión publicada no cambia hasta que publiques."
      : "Todavía no hay versión publicada.",
    endForecast: `Finalización prevista ${endLabel}${otherDay} · ${minutes} min`,
    status: busy
      ? "Guardando…"
      : dirty
        ? "Cambios sin guardar"
        : "Todo guardado",
  };
}

// Proper plural for the count shown on an activity row.
export function responsiblesLabel(count: number) {
  if (count <= 0) return "";
  return `${count} ${count === 1 ? "responsable" : "responsables"}`;
}
