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
  autosave = true,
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
  // Without autosave (demo) the edits wait for the person: «Cambios sin guardar».
  autosave?: boolean;
}) {
  const duration = durationText(totalMinutes * 60);
  const otherDay =
    endDate && endDate !== date ? ` (${displayDate(endDate)})` : "";
  // The title often carries the date already; do not repeat it.
  const datePrefix = compact
    ? `${compactDate(date)} · `
    : title && titleHasDate(title, date)
      ? ""
      : `${displayDate(date)} · `;
  return {
    // For the phone card: the date goes in its tile.
    end: totalMinutes > 0 ? `${endLabel}${otherDay}` : null,
    schedule:
      totalMinutes > 0
        ? `${datePrefix}${startLocalTime}–${endLabel}${otherDay} · ${duration}`
        : `${datePrefix}${startLocalTime} · sin actividades`,
    endForecast: `Finalización prevista ${endLabel}${otherDay} · ${duration}`,
    status: busy
      ? "Guardando…"
      : dirty && !unconfirmed && !autosave
        ? "Cambios sin guardar"
        : (saveFailureLabel(saveFailed, unconfirmed) ??
          (dirty && !unconfirmed ? "Guardando…" : "Guardado ✓")),
  };
}
// A failed save restores the previous snapshot, so nothing looks dirty: the
// label has to say it, never «saved».
function saveFailureLabel(saveFailed: boolean, unconfirmed: boolean) {
  if (unconfirmed) return "Guardado sin confirmar";
  return saveFailed ? "No se guardó" : null;
}
/**
 * One save/publish state for the whole editor. The draft saves itself 4 s after
 * a change (autosave.ts), so the title keeps saying the state of the meeting and
 * the bar shows a text, «Guardando…» / «Guardado», where the button used to be
 * (decided 18/12/2026; replaces the 24/11/2026 «Guardar ahora» while there is
 * something to save). The manual button stays where nothing saves by itself
 * (demo, an unconfirmed save) and, as «Reintentar», after a failed save.
 */
export function editorSaveState({
  published,
  unpublishedChanges,
  busy,
  dirty,
  saveFailed = false,
  unconfirmed = false,
  conflict = false,
  autosave = true,
  live = false,
}: {
  published: boolean;
  unpublishedChanges: boolean;
  busy: boolean;
  dirty: boolean;
  saveFailed?: boolean;
  unconfirmed?: boolean;
  // Somebody else saved first: the same save can never go through.
  conflict?: boolean;
  // False in the demo, where shouldAutosave never runs.
  autosave?: boolean;
  // The live of this meeting is running: every tab says «En curso».
  live?: boolean;
}) {
  const pending = !published || unpublishedChanges || dirty;
  const failure = saveFailureLabel(saveFailed, unconfirmed);
  const waiting = dirty && !unconfirmed && autosave && !failure;
  // The state of the meeting; how the save is going never goes in it.
  const publication: { tone: "ok" | "warn"; label: string } = !published
    ? { tone: "warn", label: "Borrador · sin publicar" }
    : unpublishedChanges
      ? { tone: "warn", label: "Cambios sin publicar" }
      : { tone: "ok", label: live ? "En curso" : "Publicada" };
  const save:
    | { kind: "status"; label: string }
    | { kind: "button"; label: string; disabled: boolean; failed?: boolean } =
    conflict
      ? // The notice carries «Recargar»; saving again would fail again.
        { kind: "status", label: "No se guardó" }
      : saveFailed && !unconfirmed
        ? { kind: "button", label: "Reintentar", disabled: busy, failed: true }
        : !autosave || unconfirmed
          ? {
              kind: "button",
              label: dirty || busy || failure ? "Guardar ahora" : "Guardado ✓",
              disabled: busy || !dirty,
            }
          : {
              kind: "status",
              label: busy || waiting ? "Guardando…" : "Guardado",
            };
  // Muted text for what the save control does not say itself: a button names
  // an action, not the state.
  const note =
    save.kind === "status"
      ? null
      : busy
        ? "Guardando…"
        : unconfirmed
          ? failure
          : dirty && !autosave && !failure
            ? "Cambios sin guardar"
            : null;
  // The phone card has one pill: how the save goes takes it only while it
  // matters; «Guardado» is not said (25/12/2026).
  const pill: { tone: "ok" | "warn" | "neutral" | "bad"; label: string } =
    conflict || (saveFailed && !unconfirmed)
      ? { tone: "bad", label: "No se guardó" }
      : save.kind === "status" && save.label === "Guardando…"
        ? { tone: "neutral", label: save.label }
        : publication;
  return {
    publication,
    pill,
    save,
    note,
    // «No se guardó», shown red next to «Reintentar».
    failureLabel: saveFailed && !unconfirmed ? "No se guardó" : null,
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

/** «30 min», «1,5 min» or «1 h 5 min»: how the editor writes a duration. */
export function durationText(seconds: number) {
  const minutes = seconds / 60;
  const text = (value: number) =>
    new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(value);
  if (minutes < 60) return `${text(minutes)} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${text(rest)} min` : `${hours} h`;
}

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
    durationText(Math.round(durationSeconds / 60) * 60),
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
