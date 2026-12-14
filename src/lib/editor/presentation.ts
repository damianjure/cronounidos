import { titleHasDate } from "@/lib/schedule-list";
import type { EditorBlock } from "@/lib/editor/model";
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
      description: "Setlist y responsables musicales",
    } as const;
  if (/mensaje|predicacion|ensenanza/.test(text))
    return {
      kind: "message",
      description: "Mensaje, notas y recursos de la enseñanza",
    } as const;
  if (/anuncio|comunicado/.test(text))
    return {
      kind: "announcement",
      description: "Comunicados y recursos de la reunión",
    } as const;
  if (/intercesion|oracion/.test(text))
    return {
      kind: "prayer",
      description: "Oración e intercesión por la reunión",
    } as const;
  if (/ofrenda|diezmo/.test(text))
    return {
      kind: "offering",
      description: "Momento de ofrendas y quién lo dirige",
    } as const;
  if (/bienvenida|recepcion/.test(text))
    return {
      kind: "welcome",
      description: "Recibimiento de quienes llegan",
    } as const;
  if (/cierre|despedida|bendicion/.test(text))
    return {
      kind: "closing",
      description: "Cierre y despedida de la reunión",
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
const weekdayFormatter = new Intl.DateTimeFormat("es-AR", {
  weekday: "short",
  timeZone: "UTC",
});
/** «Dom 22/11»: the phone prints the date once, in the schedule line. */
export function compactDate(isoDate: string) {
  const day = weekdayFormatter
    .format(new Date(`${isoDate}T12:00:00Z`))
    .replace(".", "");
  return `${day.charAt(0).toUpperCase()}${day.slice(1)} ${isoDate.slice(8)}/${isoDate.slice(5, 7)}`;
}
// One-line schedule plus independent publication and edit states for headings.
export function editorHeadingSummary({
  title,
  date,
  startLocalTime,
  endLabel,
  endDate,
  totalMinutes,
  busy,
  dirty,
  saveFailed = false,
  unconfirmed = false,
  compact = false,
}: {
  title?: string;
  date: string;
  startLocalTime: string;
  endLabel: string;
  endDate: string;
  totalMinutes: number;
  // Kept so callers keep passing them; the status pill says the state now.
  published?: boolean;
  unpublishedChanges?: boolean;
  busy: boolean;
  dirty: boolean;
  saveFailed?: boolean;
  unconfirmed?: boolean;
  // Phone: always «Dom 22/11 · …», because that line is the only place the date is said.
  compact?: boolean;
}) {
  const minutes = new Intl.NumberFormat("es-AR", {
    maximumFractionDigits: 2,
  }).format(totalMinutes);
  const otherDay =
    endDate && endDate !== date ? ` (${displayDate(endDate)})` : "";
  // The title often carries the date already; do not repeat it.
  const datePrefix = compact
    ? `${compactDate(date)} · `
    : title && titleHasDate(title, date)
      ? ""
      : `${displayDate(date)} · `;
  return {
    schedule:
      totalMinutes > 0
        ? `${datePrefix}${startLocalTime}–${endLabel}${otherDay} · ${minutes} min`
        : `${datePrefix}${startLocalTime} · sin actividades`,
    endForecast: `Finalización prevista ${endLabel}${otherDay} · ${minutes} min`,
    status: busy
      ? "Guardando…"
      : dirty && !unconfirmed
        ? "Cambios sin guardar"
        : (saveFailureLabel(saveFailed, unconfirmed) ?? "Guardado ✓"),
  };
}
// A failed save restores the previous snapshot, so nothing looks dirty: the
// label has to say it, never «saved».
function saveFailureLabel(saveFailed: boolean, unconfirmed: boolean) {
  if (unconfirmed) return "Guardado sin confirmar";
  return saveFailed ? "No se guardó" : null;
}
/**
 * One save/publish state for the whole editor (wireframe 24/11/2026): a single
 * line says it, and the buttons follow it. «Guardar ahora» only matters while
 * there is something to save; «Publicar» is the main action only while there is
 * something to publish.
 */
export function editorSaveState({
  published,
  unpublishedChanges,
  busy,
  dirty,
  saveFailed = false,
  unconfirmed = false,
}: {
  published: boolean;
  unpublishedChanges: boolean;
  busy: boolean;
  dirty: boolean;
  saveFailed?: boolean;
  unconfirmed?: boolean;
}) {
  const pending = !published || unpublishedChanges || dirty;
  const failure = saveFailureLabel(saveFailed, unconfirmed);
  const chip: {
    tone: "ok" | "warn";
    icon: "check" | "clock" | "edit";
    label: string;
  } = busy
    ? { tone: "warn", icon: "clock", label: "Guardando…" }
    : // Unconfirmed wins over «sin guardar»: the edit may already be stored.
      dirty && !unconfirmed
      ? { tone: "warn", icon: "edit", label: "Cambios sin guardar" }
      : failure
        ? { tone: "warn", icon: "edit", label: failure }
        : !published
          ? { tone: "warn", icon: "edit", label: "Borrador · sin publicar" }
          : unpublishedChanges
            ? { tone: "warn", icon: "edit", label: "Cambios sin publicar" }
            : { tone: "ok", icon: "check", label: "Publicada · todo guardado" };
  return {
    chip,
    saveLabel: dirty || busy || failure ? "Guardar ahora" : "Guardado ✓",
    saveDisabled: busy || !dirty,
    publishPrimary: pending,
  };
}
// Publishing is a separate permission from editing the draft: without it the
// button stays visible but disabled, with the reason next to it.
export function publishAction({
  canPublish,
  busy,
  blockCount,
}: {
  canPublish: boolean;
  busy: boolean;
  blockCount: number;
}) {
  return {
    disabled: busy || blockCount === 0 || !canPublish,
    note: canPublish
      ? null
      : "No tenés permiso para publicar; quien publica revisa tu borrador.",
  };
}
/** «1 persona» / «2 personas»: el único helper de plural del editor (CRONO-12). */
export function countLabel(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

// "Ana Martínez" → "Ana M.": the row has one line for names; the full list
// stays in the title and the accessible description.
export function shortName(name: string) {
  const [first, second] = name.trim().split(/\s+/);
  return second ? `${first} ${second[0].toUpperCase()}.` : first;
}
export function rowPeople(
  block: Pick<EditorBlock, "responsibles" | "guests">,
  people: { id: string; name: string }[],
) {
  const entries = [
    ...block.responsibles.map((r) => {
      const name = people.find((p) => p.id === r.personId)?.name;
      return name
        ? { full: name, short: shortName(name) }
        : { full: "Persona sin nombre", short: "Persona sin nombre" };
    }),
    ...block.guests.map((g) => {
      const label = `${g.name} (invitado)`;
      return { full: label, short: label };
    }),
  ];
  const extra = entries.length - 2;
  return {
    empty: entries.length === 0,
    visible: entries.length
      ? entries
          .slice(0, 2)
          .map((e) => e.short)
          .join(", ") + (extra > 0 ? ` +${extra}` : "")
      : "Sin responsable",
    full: entries.map((e) => e.full).join(", "),
  };
}

/**
 * Names of the songs played in one part of a block, in the block's song order.
 * A song assigned to a part that no longer exists is not in any part.
 */
export function songNamesOfPart(
  block: Pick<EditorBlock, "songIds" | "songParts">,
  songs: { id: string; name: string }[],
  partKey: string,
) {
  return block.songIds
    .filter((id) => block.songParts?.[id] === partKey)
    .map((id) => songs.find((s) => s.id === id)?.name ?? "Canción sin nombre");
}

/** Songs of a block in order, each with its lead voice (null = none yet). */
export function songLeadRows(
  block: Pick<EditorBlock, "songIds" | "songLeads">,
  songs: { id: string; name: string }[],
  people: { id: string; name: string }[],
) {
  const rows = block.songIds.map((id) => {
    const leadId = block.songLeads?.[id] ?? null;
    return {
      id,
      title: songs.find((s) => s.id === id)?.name ?? "Canción sin nombre",
      leadId,
      leadName: leadId
        ? (people.find((p) => p.id === leadId)?.name ?? "Persona sin nombre")
        : null,
    };
  });
  return { rows, missing: rows.filter((r) => !r.leadId).length };
}

export const PUBLISH_BLOCKED_REASON = "Agregá una actividad para publicar.";

// Sheet subtitle: type · start · minutes, without repeating the activity name.
export function editorDetailSubtitle(
  name: string,
  type: string | undefined,
  start: string | undefined,
  durationSeconds: number,
) {
  return [
    type !== name && type,
    start,
    `${Math.round(durationSeconds / 60)} min`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Start time of each part of a block («10:30» + 5 min + 10 min → «10:30»,
 * «10:35»): the row lists them under the block. The clock wraps at midnight.
 */
export function partStartLabels(
  blockStart: string,
  parts: readonly { durationSeconds: number }[],
) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(blockStart.trim());
  if (!match) return parts.map(() => "");
  let minutes = Number(match[1]) * 60 + Number(match[2]);
  return parts.map((part) => {
    const label = `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
    minutes += Math.round(part.durationSeconds / 60);
    return label;
  });
}
