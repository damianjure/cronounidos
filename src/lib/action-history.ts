import { orderedRange } from "@/lib/iso-day";
import { z } from "zod";
import { ARGENTINA_ZONE } from "@/lib/schedule-list";

// Read side of public.action_history() (E21): who did what, newest first. The
// database decides who may read what; this file only parses and words it.
export const PAGE_SIZE = 25;

const historySources = {
  assignments: "Asignaciones",
  removals: "Bajas de equipo",
  faculties: "Facultades",
  tasks: "Tareas",
  rehearsals: "Ensayos",
  participation: "Participación",
  live: "En vivo",
  participants: "Invitados",
  accounts: "Cuentas",
  notes: "Notas (accesos)",
  lyrics: "Letras",
  music: "Música",
  multimedia: "Multimedia",
} as const;
export type HistorySource = keyof typeof historySources;
const isSource = (v: string): v is HistorySource => v in historySources;

// The pills of the screen: each one gathers several of the types above.
export const historyGroups = {
  reuniones: {
    label: "Reuniones",
    sources: [
      "assignments",
      "tasks",
      "rehearsals",
      "live",
      "participation",
      "lyrics",
      "music",
      "multimedia",
    ],
  },
  personas: {
    label: "Personas",
    sources: ["removals", "faculties", "participants", "accounts"],
  },
  accesos: { label: "Accesos", sources: ["notes"] },
} as const satisfies Record<
  string,
  { label: string; sources: readonly HistorySource[] }
>;
export type HistoryGroup = keyof typeof historyGroups;
const isGroup = (v: string): v is HistoryGroup => v in historyGroups;

export const historyPage = z.object({
  total: z.number().int().nonnegative(),
  rows: z.array(
    z.object({
      at: z.string(),
      source: z.string(),
      kind: z.string(),
      teamId: z.string().nullable(),
      teamName: z.string().nullable(),
      meetingId: z.string().nullable(),
      meetingTitle: z.string().nullable(),
      meetingDate: z.string().nullable(),
      actorId: z.string().nullable(),
      actorName: z.string().nullable(),
      subject: z.string().nullable(),
      detail: z.record(z.string(), z.unknown()).default({}),
    }),
  ),
});
export type HistoryRow = z.infer<typeof historyPage>["rows"][number];

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type HistoryQuery = {
  equipo?: string;
  fuente?: string;
  desde?: string;
  hasta?: string;
  pagina?: string;
};
export type HistoryFilters = {
  team: string | null;
  /** The pill: one of `historyGroups`, null for «Todo». */
  source: HistoryGroup | null;
  from: string | null;
  to: string | null;
  page: number;
};
// Anything malformed is dropped (never sent to the database).
export function historyFilters(query: HistoryQuery): HistoryFilters {
  const page = Number.parseInt(query.pagina ?? "1", 10);
  return {
    team: query.equipo && uuid.test(query.equipo) ? query.equipo : null,
    source: query.fuente && isGroup(query.fuente) ? query.fuente : null,
    ...orderedRange(query.desde, query.hasta),
    page: Number.isFinite(page) && page > 0 && page < 100000 ? page : 1,
  };
}

const zone = "-03:00"; // Argentina has no daylight saving time.
export function historyRpcArgs(orgId: string, f: HistoryFilters) {
  return {
    p_org: orgId,
    p_team: f.team,
    // A comma-separated list: the database matches any of them.
    p_source: f.source ? historyGroups[f.source].sources.join(",") : null,
    p_actor: null,
    p_from: f.from ? `${f.from}T00:00:00${zone}` : null,
    p_to: f.to ? `${f.to}T23:59:59.999${zone}` : null,
    p_limit: PAGE_SIZE,
    p_offset: (f.page - 1) * PAGE_SIZE,
  };
}

const words: Record<string, string> = {
  "assignments:created": "Se creó una asignación",
  "assignments:changed": "Cambió una asignación",
  "assignments:removed_from_team":
    "Se liberó el puesto de alguien que dejó el equipo",
  "assignments:replacement_proposed": "Se propuso un reemplazo",
  "removals:member_removed": "Se retiró a una persona del equipo",
  "faculties:enabled": "Se habilitó una facultad",
  "faculties:disabled": "Se quitó una facultad",
  "tasks:cancelled": "Se canceló una tarea",
  "tasks:reactivated": "Se reactivó una tarea",
  "tasks:deleted": "Se eliminó una tarea",
  "tasks:restored": "Se restauró una tarea",
  "tasks:cant_do": "Una persona no puede hacer una tarea",
  "tasks:proposed": "Se propuso una tarea",
  "tasks:accepted": "Se aceptó una propuesta de tarea",
  "tasks:declined": "Se rechazó una propuesta de tarea",
  "tasks:proposal_cancelled": "Se canceló una propuesta de tarea",
  "rehearsals:withdrawn": "Un equipo se retiró de un ensayo",
  "participation:state_recorded": "Se registró la participación",
  "live:start": "Comenzó la reunión en vivo",
  "live:previous": "Se volvió a la actividad anterior en vivo",
  "live:close": "Se cerró la reunión en vivo",
  "live:control_start": "Se tomó el control del en vivo",
  "live:control_take": "Se tomó el control del en vivo",
  "live:control_release": "Se soltó el control del en vivo",
  "live:control_handover": "Se cedió el control del en vivo",
  "live:control_handover_offer": "Se ofreció ceder el control del en vivo",
  "live:control_handover_decline":
    "Se rechazó la oferta de control del en vivo",
  "live:changes_sent": "Se enviaron cambios al en vivo",
  "live:changes_withdrawn": "Se retiraron cambios pendientes del en vivo",
  "live:changes_applied": "Se aplicaron cambios al en vivo",
  "participants:created": "Se agregó una persona invitada",
  "participants:removed": "Se quitó una persona invitada",
  "participants:responded": "Una persona invitada respondió",
  "accounts:suspended": "Se suspendió una cuenta",
  "accounts:reactivated": "Se reactivó una cuenta",
  "accounts:deleted": "Se eliminó una cuenta",
  "notes:lost_team":
    "Una persona perdió el acceso a una nota por salir del equipo",
  "notes:lost_confirmation":
    "Una persona perdió el acceso a una nota por perder su confirmación",
  "notes:regained_confirmation": "Una persona recuperó el acceso a una nota",
  "lyrics:lyrics_changed": "Se corrigió la letra de una canción",
  "lyrics:lyrics_undone": "Se deshizo una corrección de letra",
  "music:song_added": "Se agregó una canción a la biblioteca",
  "music:song_deleted": "Se eliminó una canción de la biblioteca",
  "music:song_media_changed": "Se cambió el BPM o los enlaces de una canción",
  "music:song_details_changed":
    "Se cambió el título o el artista de una canción",
  "music:chords_saved": "Se guardó el cifrado de una canción",
  "music:chords_undone": "Se deshizo un cambio de cifrado",
  "music:song_note_saved": "Se editó la nota interna de una canción",
  "music:repertoire_saved": "Se guardó el setlist de una reunión",
  "music:repertoire_undone": "Se deshizo un cambio de setlist",
  "music:lead_voices_saved": "Se guardaron las voces de una canción",
  "music:worship_team_saved": "Se guardó el equipo del día",
  "music:worship_note_saved": "Se cambió la aclaración de salida",
  "music:advance_saved": "Se cargó un setlist previo",
  "music:advance_chosen": "Se eligió la reunión de un setlist previo",
  "music:advance_retried": "Se reintentó compartir un setlist previo",
  "music:link_added": "Se agregó un enlace de Música a una actividad",
  "music:link_removed": "Se quitó un enlace de Música de una actividad",
  "multimedia:material_prepared": "Se marcó el material como Preparado",
  "multimedia:lyrics_reviewed": "Se revisó la letra de una canción",
  "multimedia:propresenter_updated": "Se actualizó una letra en ProPresenter",
  "multimedia:link_added": "Se agregó un enlace de Multimedia a una actividad",
  "multimedia:link_removed":
    "Se quitó un enlace de Multimedia de una actividad",
};
export function historyWords(row: Pick<HistoryRow, "source" | "kind">) {
  return (
    words[`${row.source}:${row.kind}`] ??
    `${isSource(row.source) ? historySources[row.source] : row.source}: ${row.kind}`
  );
}

type Sentence = (who: string, row: HistoryRow) => string;
const inTeam = (row: HistoryRow) => (row.teamName ? ` en ${row.teamName}` : "");
// What a changed assignment became: said by the person, or marked by another.
const answers: Record<
  string,
  { own: string; of: (row: HistoryRow) => string } | undefined
> = {
  confirmed: {
    own: "confirmó",
    of: (r) => `marcó que ${r.subject} confirmó`,
  },
  unavailable: {
    own: "avisó que no puede",
    of: (r) => `marcó que ${r.subject} no puede`,
  },
  unsure: {
    own: "avisó que aún no sabe si puede",
    of: (r) => `marcó que ${r.subject} aún no sabe si puede`,
  },
};
// «Carla asignó a Paula en Guitarra»: only where the read names both the actor
// and the person concerned. Any other row keeps its plain words.
const sentences: Record<string, Sentence> = {
  "assignments:created": (who, r) =>
    who === r.subject
      ? `${who} se asignó${inTeam(r)}`
      : `${who} asignó a ${r.subject}${inTeam(r)}`,
  "assignments:changed": (who, r) => {
    const own = who === r.subject;
    if (r.detail?.released)
      return own
        ? `${who} dejó su puesto${inTeam(r)}`
        : `${who} quitó a ${r.subject} de su puesto${inTeam(r)}`;
    const answer = answers[String(r.detail?.status)];
    if (answer) return `${who} ${own ? answer.own : answer.of(r)}${inTeam(r)}`;
    return own
      ? `${who} cambió su asignación${inTeam(r)}`
      : `${who} cambió la asignación de ${r.subject}${inTeam(r)}`;
  },
  "assignments:removed_from_team": (_who, r) =>
    `Se liberó el puesto de ${r.subject}, que dejó el equipo${inTeam(r)}`,
  "assignments:replacement_proposed": (who, r) =>
    `${who} propuso un reemplazo de ${r.subject}${inTeam(r)}`,
  "removals:member_removed": (who, r) =>
    `${who} retiró a ${r.subject}${r.teamName ? ` de ${r.teamName}` : ""}`,
  "faculties:enabled": (who, r) =>
    `${who} habilitó una facultad a ${r.subject}${inTeam(r)}`,
  "faculties:disabled": (who, r) =>
    `${who} quitó una facultad a ${r.subject}${inTeam(r)}`,
  "accounts:suspended": (who, r) =>
    `${who} suspendió la cuenta de ${r.subject}`,
  "accounts:reactivated": (who, r) =>
    `${who} reactivó la cuenta de ${r.subject}`,
  // The deleted profile no longer has a name to say.
  "accounts:deleted": (who) => `${who} eliminó una cuenta`,
  "lyrics:lyrics_changed": (who, r) =>
    `${who} corrigió la letra de «${r.subject}»`,
  "lyrics:lyrics_undone": (who, r) =>
    `${who} deshizo la corrección de la letra de «${r.subject}»`,
  "music:song_added": (who, r) =>
    `${who} agregó «${r.subject}» a la biblioteca`,
  "music:song_deleted": (who, r) =>
    `${who} eliminó «${r.subject}» de la biblioteca`,
  "music:song_media_changed": (who, r) =>
    `${who} cambió el BPM o los enlaces de «${r.subject}»`,
  "music:song_details_changed": (who, r) =>
    `${who} cambió el título o el artista de «${r.subject}»`,
  "music:chords_saved": (who, r) =>
    `${who} guardó el cifrado de «${r.subject}»`,
  "music:chords_undone": (who, r) =>
    `${who} deshizo el cambio de cifrado de «${r.subject}»`,
  "music:song_note_saved": (who, r) =>
    `${who} editó la nota interna de «${r.subject}»`,
  "music:lead_voices_saved": (who, r) =>
    `${who} guardó las voces de «${r.subject}»`,
  "multimedia:lyrics_reviewed": (who, r) =>
    `${who} revisó la letra de «${r.subject}»`,
  "multimedia:propresenter_updated": (who, r) =>
    `${who} actualizó «${r.subject}» en ProPresenter`,
};
/** One sentence with who did it, or null when the row lacks the actor or subject. */
export function historySentence(row: HistoryRow) {
  const make = sentences[`${row.source}:${row.kind}`];
  if (!make || !row.actorName || !row.subject) return null;
  return make(row.actorName, row);
}

const dayKey = (ms: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: ARGENTINA_ZONE }).format(ms);
const dayName = (ms: number) => {
  const parts = new Intl.DateTimeFormat("es-AR", {
    timeZone: ARGENTINA_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).formatToParts(ms);
  const part = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const text = `${part("weekday")} ${part("day")} de ${part("month")}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
};
const hour = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", {
    timeZone: ARGENTINA_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
export const historyHour = hour;

// Rows are already newest first; they are cut into days of the Argentine
// calendar («Hoy», «Ayer», then the date) keeping that order. Any list can be
// cut this way (Avisos uses it too); `at` says when each row happened.
export function groupRowsByDay<T>(
  rows: T[],
  at: (row: T) => string,
  now = Date.now(),
) {
  const today = dayKey(now);
  const yesterday = dayKey(now - 86_400_000);
  const groups: { key: string; label: string; rows: T[] }[] = [];
  for (const row of rows) {
    const ms = Date.parse(at(row));
    const key = dayKey(ms);
    let group = groups.at(-1);
    if (group?.key !== key) {
      group = {
        key,
        label: key === today ? "Hoy" : key === yesterday ? "Ayer" : dayName(ms),
        rows: [],
      };
      groups.push(group);
    }
    group.rows.push(row);
  }
  return groups;
}

export function groupByDay(rows: HistoryRow[], now = Date.now()) {
  return groupRowsByDay(rows, (row) => row.at, now);
}
