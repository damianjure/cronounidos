import { partStartLabels } from "@/lib/editor/presentation";
import { durationText } from "@/lib/editor/presentation";
import { minutesLabel } from "@/lib/live/model";
import { appPath } from "@/lib/app-path";
import { songLinks, type MediaLink } from "@/lib/media-links";
import { z } from "zod";
import {
  safeUrl,
  type Catalog,
  type EditorSnapshot,
  plannedTimes,
  isFreeBlock,
  isHeaderBlock,
  FREE_TIME_NAME,
} from "@/lib/editor/model";

export type AgendaPerson = { id: string; name: string; role: string };
export type AgendaGuest = { name: string; role: string };
export function guestLabel(guest: AgendaGuest) {
  return guest.role ? `${guest.name} · ${guest.role}` : guest.name;
}
export type AgendaSection = {
  id: string;
  title: string;
  text?: string;
  href?: string;
  links?: MediaLink[];
};
// One sequential part of a block, as whoever serves reads it: no notes.
export type AgendaPart = {
  key: string;
  title: string;
  start: string;
  durationSeconds: number;
  person: string | null;
  songs: string[];
};
export type AgendaBlock = {
  id: string;
  name: string;
  start: string;
  // Planned end, shown for free time ("14:30–14:35").
  end?: string;
  durationSeconds: number;
  // Free time: no activity, shown as «Libre».
  free?: boolean;
  // Section title: no time, no people; groups the rows that follow.
  header?: boolean;
  people: AgendaPerson[];
  // One-time guests: name and role, not directory people.
  guests?: AgendaGuest[];
  teams: { id: string; name: string; people: AgendaPerson[] }[];
  parts?: AgendaPart[];
  sections: { title: string; items: AgendaSection[] }[];
  // Songs prepared but not shared by Música yet: said instead of a list.
  songsNote?: string;
  // Only set when the viewer is linked to a person (consultation view).
  relevance?: AgendaRelevance;
};
export type AgendaRelevance = "mine" | "team" | null;
export type AgendaScope = "all" | "mine" | "team";
export type AgendaViewer = { personId: string | null; teamIds: string[] };
export type Agenda = {
  meetingId: string;
  title: string;
  date: string;
  status: string;
  draft: boolean;
  hasDraft: boolean;
  canEdit: boolean;
  // Admin/Producción may export the published program (A45).
  canShare?: boolean;
  blocks: AgendaBlock[];
  // Null when the account has no linked person: there is nothing to prioritize.
  viewer?: AgendaViewer | null;
  // The viewer holds a post of the meeting itself, not of one activity.
  wholeMeeting?: boolean;
};
// What the viewer has to do with one activity, from the facts the database
// computes for the caller (get_agenda_relevance). «Mío» wins over «Mi equipo».
export type AgendaFacts = { mine: boolean; teamIds: string[] };
export function agendaRelevance(
  facts: AgendaFacts | undefined,
  viewer: AgendaViewer,
): AgendaRelevance {
  if (!facts) return null;
  if (facts.mine) return "mine";
  const mine = new Set(viewer.teamIds);
  return facts.teamIds.some((id) => mine.has(id)) ? "team" : null;
}
// Filter without reordering, and say how many activities were hidden so the
// list never pretends to be a continuous timeline.
export function scopeAgenda(blocks: AgendaBlock[], scope: AgendaScope) {
  const visible =
    scope === "all"
      ? blocks
      : blocks.filter(
          (b) =>
            b.relevance === "mine" ||
            (scope === "team" && b.relevance === "team"),
        );
  return { visible, hidden: blocks.length - visible.length };
}
// E4 · option 3: «Armado» counts activities that have a responsible. Section
// headers and free time never carry people, so they do not count.
export function agendaReadiness(blocks: AgendaBlock[]) {
  const counted = blocks.filter((b) => !b.header && !b.free);
  return {
    done: counted.filter((b) => b.people.length > 0).length,
    total: counted.length,
  };
}
// Who is in charge, in one line: each person once, then «y N más».
export function peopleLabel(people: AgendaPerson[]) {
  const names = [...new Map(people.map((p) => [p.id, p.name])).values()];
  if (names.length < 2) return names[0] ?? "";
  return `${names[0]} y ${names.length - 1} más`;
}
// When the program ends and how long it lasts; headers add no time.
export function programSpan(
  blocks: Pick<AgendaBlock, "end" | "durationSeconds">[],
) {
  const end = blocks.at(-1)?.end;
  if (!end) return null;
  return {
    end,
    durationSeconds: blocks.reduce((sum, b) => sum + b.durationSeconds, 0),
  };
}
// How many items a block has under one of its detail sections.
export function sectionCount(
  block: Pick<AgendaBlock, "sections">,
  title: "Canciones" | "Actividades paralelas",
) {
  return block.sections?.find((s) => s.title === title)?.items.length ?? 0;
}
// The edit link may already carry ?volver=; the block joins it with &.
export function blockEditHref(editHref: string, blockId: string) {
  return `${editHref}${editHref.includes("?") ? "&" : "?"}block=${encodeURIComponent(blockId)}`;
}
export function consultationRevision(meeting: {
  published_revision_id: string | null;
  draft_revision_id: string | null;
}) {
  // Never prefer an editable draft to an existing published plan.
  return meeting.published_revision_id ?? meeting.draft_revision_id;
}
/** Start and end of consecutive blocks, in the meeting's own timezone. */
export function blockClock(scheduledStart: string, timeZone: string) {
  const format = new Intl.DateTimeFormat("es-AR", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  let cursor = Date.parse(scheduledStart);
  return (durationSeconds: number) => {
    const start = format.format(new Date(cursor));
    cursor += durationSeconds * 1000;
    return { start, end: format.format(new Date(cursor)) };
  };
}
export function songTitle(title: string, key?: string | null) {
  return key ? `${title} (${key})` : title;
}
export function resourceHref(id: string, url: string | null, hasFile: boolean) {
  if (hasFile) return appPath(`/recursos/${z.uuid().parse(id)}`);
  return safeUrl.safeParse(url).success ? url! : undefined;
}
// «09:30–12:30»: from the first row after a header to the end of the last row
// before the next header (or the end of the day).
export function sectionRange(
  blocks: Pick<AgendaBlock, "header" | "start" | "end">[],
  index: number,
) {
  const rows: typeof blocks = [];
  for (let i = index + 1; i < blocks.length && !blocks[i].header; i++)
    rows.push(blocks[i]);
  const first = rows[0];
  const last = rows[rows.length - 1];
  return first && last?.end ? `${first.start}–${last.end}` : "";
}
// Visual group of a row so a long day reads in chunks. Derived from what the
// block already says (name, guests, teams); nothing is stored for it.
export type AgendaTone = "music" | "speaker" | "forum" | "rest";
const REST_NAME =
  /^(café|cafe|almuerzo|descanso|preparación|preparacion|break)(?!\p{L})/iu;
const MUSIC_NAME = /alabanza|adoración|adoracion|música|musica/i;
export function agendaTone(
  b: Pick<AgendaBlock, "name" | "free" | "guests" | "teams">,
): AgendaTone | undefined {
  const name = b.name.trim();
  if (b.free || REST_NAME.test(name)) return "rest";
  if (/^foro(?!\p{L})/iu.test(name)) return "forum";
  if (MUSIC_NAME.test(name) || b.teams.some((t) => MUSIC_NAME.test(t.name)))
    return "music";
  if (b.guests?.length) return "speaker";
  return undefined;
}
export function freeTimeLabel(name: string) {
  const own = name.trim();
  return own && own !== FREE_TIME_NAME ? `Libre · ${own}` : "Libre";
}
/** Adds each part's start time and names its songs; unknown songs are left out. */
export function agendaParts(
  blockStart: string,
  parts: {
    key: string;
    title: string;
    durationSeconds: number;
    person: string | null;
    songIds: string[];
  }[],
  songName: (id: string) => string | undefined,
): AgendaPart[] {
  const starts = partStartLabels(blockStart, parts);
  return parts.map(({ songIds, ...part }, i) => ({
    ...part,
    start: starts[i],
    songs: songIds.flatMap((id) => songName(id) ?? []),
  }));
}
export function editorAgenda(
  snapshot: EditorSnapshot,
  catalog: Catalog,
): AgendaBlock[] {
  const times = plannedTimes(snapshot.metadata, snapshot.blocks);
  return snapshot.blocks.map((b, index) => {
    const people = b.responsibles.flatMap((r) => {
      const person = catalog.people.find((p) => p.id === r.personId);
      return person
        ? [
            {
              id: person.id,
              name: person.name,
              role:
                catalog.roles.find((role) => role.id === r.roleId)?.name ??
                "Responsable",
            },
          ]
        : [];
    });
    const teamIds = new Set(
      [b.teamId, ...b.responsibles.map((r) => r.teamId)].filter(
        (id): id is string => !!id,
      ),
    );
    return {
      id: b.clientKey,
      name: b.name,
      start: times[index].label,
      end: times[index].endLabel,
      durationSeconds: b.durationSeconds,
      free: isFreeBlock(b),
      header: isHeaderBlock(b),
      guests: b.guests,
      parts: agendaParts(
        times[index].label,
        b.parts.map((p) => ({
          key: p.clientKey,
          title: p.title,
          durationSeconds: p.durationSeconds,
          person: catalog.people.find((x) => x.id === p.personId)?.name ?? null,
          songIds: b.songIds.filter((id) => b.songParts?.[id] === p.clientKey),
        })),
        (id) => catalog.songs.find((s) => s.id === id)?.name,
      ),
      people,
      teams: [...teamIds].flatMap((id) => {
        const team = catalog.teams.find((t) => t.id === id);
        return team
          ? [
              {
                id,
                name: team.name,
                people: people.filter((p) =>
                  b.responsibles.some(
                    (r) => r.personId === p.id && r.teamId === id,
                  ),
                ),
              },
            ]
          : [];
      }),
      sections: [
        {
          title: "Notas",
          items: b.notes.trim()
            ? [
                {
                  id: "notes",
                  title: "Indicaciones de la actividad",
                  text: b.notes,
                },
              ]
            : [],
        },
        ...(
          [
            ["Canciones", b.songIds, catalog.songs],
            ["Mensaje", b.messageIds, catalog.messages],
            ["Anuncios", b.announcementIds, catalog.announcements],
          ] as const
        ).map(([title, ids, items]) => ({
          title,
          items: ids.flatMap((id) => {
            const item = items.find((i) => i.id === id);
            return item
              ? [
                  {
                    id,
                    title:
                      title === "Canciones" && b.songKeys?.[id]
                        ? `${item.name} (${b.songKeys[id]})`
                        : item.name,
                    text: item.description,
                    links:
                      title === "Canciones"
                        ? songLinks(
                            catalog.songs.find((s) => s.id === id) ?? {},
                          )
                        : [],
                  },
                ]
              : [];
          }),
        })),
        {
          title: "Recursos",
          items: b.resourceIds.flatMap((id) => {
            const item = catalog.resources.find((r) => r.id === id);
            return item
              ? [
                  {
                    id,
                    title: item.name,
                    href: resourceHref(id, item.url, !!item.storagePath),
                  },
                ]
              : [];
          }),
        },
        {
          title: "Actividades en simultáneo",
          items: b.subactivities.map((s) => ({
            id: s.clientKey,
            title: s.title,
            text: `Desde +${durationText(s.offsetSeconds)} · ${minutesLabel(s.durationSeconds)}${s.notes ? `\n${s.notes}` : ""}`,
          })),
        },
        {
          title: "Más información",
          items: b.fieldSchema.flatMap((f) => {
            const value = b.customFields[f.key];
            return value !== null && value !== undefined && value !== ""
              ? [
                  {
                    id: f.key,
                    title: f.label,
                    text:
                      typeof value === "boolean"
                        ? value
                          ? "Sí"
                          : "No"
                        : String(value),
                    href:
                      f.type === "url" && safeUrl.safeParse(value).success
                        ? String(value)
                        : undefined,
                  },
                ]
              : [];
          }),
        },
      ].filter((s) => s.items.length),
    };
  });
}
