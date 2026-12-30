import { monthTitle } from "@/lib/availability/calendar";
import { blockPresentation } from "@/lib/editor/presentation";

// «Por reunión»: groups what each meeting's latest draft uses (series, message,
// songs, announcements, resources) so the editor can see what is missing. Pure:
// the loader reads the rows, this only combines them.
export type MeetingRow = {
  id: string;
  title: string;
  date: string;
  status: string;
  series_id: string | null;
};
export type RevisionRow = { id: string; meeting_id: string; revision: number };
export type BlockRow = { id: string; revision_id: string; name: string };
export type LinkRow = { block_id: string } & Record<string, string>;
export type MessageRow = {
  id: string;
  title: string;
  slides_url: string | null;
};
export type ResourceRow = {
  id: string;
  title: string;
  url: string | null;
  storage_path: string | null;
};
export type SongRow = { id: string; lyrics: string | null };

type BlockSummary = {
  name: string;
  links: { id: string; title: string }[];
};
export type MeetingContents = {
  id: string;
  title: string;
  date: string;
  status: string;
  series: string | null;
  message: {
    title: string;
    preacher: string | null;
    slidesUrl: string | null;
  } | null;
  songs: number;
  songsWithoutLyrics: number;
  announcements: number;
  resources: number;
  blocks: BlockSummary[];
  /** Reasons the meeting still lacks something; «Sin enlace» is never one. */
  missing: string[];
  /** False when the reader cannot open its Setlist: the count goes without a
   * link. Unset when it is not known, and the page itself answers. */
  opensSetlist?: boolean;
};

export type ContentsInput = {
  meetings: MeetingRow[];
  revisions: RevisionRow[];
  blocks: BlockRow[];
  blockSongs: LinkRow[];
  /** meetingId -> the songs of its Setlist, the only list of the meeting. Null
   * when it could not be read: the ones of the programme count. */
  setlistSongs?: Map<string, string[]> | null;
  blockAnnouncements: LinkRow[];
  blockMessages: LinkRow[];
  resourceLinks: LinkRow[];
  series: { id: string; title: string }[];
  messages: MessageRow[];
  resources: ResourceRow[];
  songs: SongRow[];
  /** messageId -> display name of the preacher, already filtered by what the
   * person may see (empty when the name is hidden from them). */
  preachers: Map<string, string>;
};

export function summarizeMeetings(input: ContentsInput): MeetingContents[] {
  // Latest revision per meeting: it is the draft the editor works on.
  const latest = new Map<string, RevisionRow>();
  for (const r of input.revisions) {
    const current = latest.get(r.meeting_id);
    if (!current || r.revision > current.revision) latest.set(r.meeting_id, r);
  }
  const series = new Map(input.series.map((s) => [s.id, s.title]));
  const messages = new Map(input.messages.map((m) => [m.id, m]));
  const resources = new Map(input.resources.map((r) => [r.id, r]));
  const lyrics = new Map(input.songs.map((s) => [s.id, s.lyrics]));
  const byBlock = (rows: LinkRow[], key: string) => {
    const map = new Map<string, string[]>();
    for (const row of rows)
      map.set(row.block_id, [...(map.get(row.block_id) ?? []), row[key]]);
    return map;
  };
  const songsOf = byBlock(input.blockSongs, "song_id");
  const announcementsOf = byBlock(input.blockAnnouncements, "announcement_id");
  const messagesOf = byBlock(input.blockMessages, "message_id");
  const resourcesOf = byBlock(input.resourceLinks, "resource_id");

  return input.meetings.map((meeting) => {
    const revision = latest.get(meeting.id);
    const blocks = input.blocks.filter((b) => b.revision_id === revision?.id);
    const songIds = new Set(
      input.setlistSongs
        ? (input.setlistSongs.get(meeting.id) ?? [])
        : blocks.flatMap((b) => songsOf.get(b.id) ?? []),
    );
    const messageIds = blocks.flatMap((b) => messagesOf.get(b.id) ?? []);
    const messageRow = messageIds.length ? messages.get(messageIds[0]) : null;
    const resourceIds = new Set(
      blocks.flatMap((b) => resourcesOf.get(b.id) ?? []),
    );
    const announcements = new Set(
      blocks.flatMap((b) => announcementsOf.get(b.id) ?? []),
    );
    const songsWithoutLyrics = [...songIds].filter(
      (id) => !(lyrics.get(id) ?? "").trim(),
    ).length;
    const missing: string[] = [];
    const kinds = new Set(blocks.map((b) => blockPresentation(b.name).kind));
    if (kinds.has("message") && !messageRow) missing.push("Falta mensaje");
    if (kinds.has("music") && songIds.size === 0) missing.push("Sin canciones");
    if (songsWithoutLyrics > 0)
      missing.push(
        songsWithoutLyrics === 1
          ? "1 canción sin letra"
          : `${songsWithoutLyrics} canciones sin letra`,
      );
    return {
      id: meeting.id,
      title: meeting.title,
      date: meeting.date,
      status: meeting.status,
      series: meeting.series_id
        ? (series.get(meeting.series_id) ?? null)
        : null,
      message: messageRow
        ? {
            title: messageRow.title,
            preacher: input.preachers.get(messageRow.id) ?? null,
            slidesUrl: messageRow.slides_url,
          }
        : null,
      songs: songIds.size,
      songsWithoutLyrics,
      announcements: announcements.size,
      resources: resourceIds.size,
      blocks: blocks.map((b) => ({
        name: b.name,
        links: (resourcesOf.get(b.id) ?? []).flatMap((id) => {
          const r = resources.get(id);
          return r ? [{ id, title: r.title }] : [];
        }),
      })),
      missing,
    };
  });
}

/** «Con faltantes»: a missing message, no songs, or songs without lyrics.
 * A block without a link is informational and never lands here. */
export function withMissing(list: MeetingContents[]) {
  return list.filter((m) => m.missing.length > 0);
}

/** Past meetings grouped by month, newest first («Noviembre 2026»). */
export function groupByMonth(list: MeetingContents[]) {
  const groups: { label: string; items: MeetingContents[] }[] = [];
  for (const meeting of list) {
    const label = monthTitle(
      Number(meeting.date.slice(0, 4)),
      Number(meeting.date.slice(5, 7)),
    );
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(meeting);
    else groups.push({ label, items: [meeting] });
  }
  return groups;
}

/** Where each catalog item is used: «Usada en 4 reuniones · próxima: …». */
export function usageText(
  dates: string[],
  today: string,
  formatDate: (iso: string) => string,
): string {
  const unique = [...new Set(dates)].sort();
  if (!unique.length) return "Sin usar todavía";
  const count = `Usada en ${unique.length} ${unique.length === 1 ? "reunión" : "reuniones"}`;
  const next = unique.find((d) => d >= today);
  if (next) return `${count} · próxima: ${formatDate(next)}`;
  return `${count} · última: ${formatDate(unique[unique.length - 1])}`;
}
