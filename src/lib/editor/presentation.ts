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
  if (/intercesion|oracion/.test(text))
    return {
      kind: "prayer",
      description: "Oración e intercesión por el encuentro",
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
      description: "Cierre y despedida del encuentro",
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
  title,
  date,
  startLocalTime,
  endLabel,
  endDate,
  totalMinutes,
  published,
  unpublishedChanges = true,
  busy,
  dirty,
}: {
  title?: string;
  date: string;
  startLocalTime: string;
  endLabel: string;
  endDate: string;
  totalMinutes: number;
  published: boolean;
  // Draft differs from the published version (defaults to true: the safe wording).
  unpublishedChanges?: boolean;
  busy: boolean;
  dirty: boolean;
}) {
  const minutes = new Intl.NumberFormat("es-AR", {
    maximumFractionDigits: 2,
  }).format(totalMinutes);
  const otherDay =
    endDate && endDate !== date ? ` (${displayDate(endDate)})` : "";
  // The title often carries the date already; do not repeat it.
  const datePrefix =
    title && titleHasDate(title, date) ? "" : `${displayDate(date)} · `;
  return {
    schedule:
      totalMinutes > 0
        ? `${datePrefix}${startLocalTime}–${endLabel}${otherDay} · ${minutes} min`
        : `${datePrefix}${startLocalTime} · sin actividades`,
    // The draft is always what is edited; the pill says whether a published
    // version exists alongside it, the note says what publishing affects.
    draftBadge: published
      ? unpublishedChanges || dirty
        ? "Borrador · hay versión publicada"
        : "Publicada · sin cambios pendientes"
      : "Borrador · sin publicar",
    // Unpublished needs no note: the draft pill already says it. Without
    // pending changes there is nothing to explain either.
    publication:
      published && (unpublishedChanges || dirty)
        ? "La versión publicada no cambia hasta que publiques."
        : "",
    endForecast: `Finalización prevista ${endLabel}${otherDay} · ${minutes} min`,
    status: busy ? "Guardando…" : dirty ? "Cambios sin guardar" : "Guardado ✓",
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
      : "No tenés permiso para publicar. Podés guardar el borrador; quien publica lo revisa y lo publica.",
  };
}
/** «1 persona» / «2 personas»: el único helper de plural del editor (CRONO-12). */
export function countLabel(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

// "Ana Martínez" → "Ana M.": the row has one line for names; the full list
// stays in the title and the accessible description.
function shortName(name: string) {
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

// One line of help above the timeline; it stays visible (no stored "seen" flag).
export const editorHintText = (mobile: boolean) =>
  mobile
    ? "Arrastrá ⠿ para mover · tocá para ver"
    : "Arrastrá desde el handle o usá las flechas. También podés reordenar con el teclado.";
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
