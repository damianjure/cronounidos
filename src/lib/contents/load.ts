import "server-only";
import { z } from "zod";
import type { editorContext } from "@/lib/editor/server";
import {
  summarizeMeetings,
  type BlockRow,
  type LinkRow,
  type MessageRow,
  type MeetingRow,
  type ResourceRow,
  type RevisionRow,
  type SongRow,
} from "./by-meeting";
import { placesByItem, type UsePlace } from "./places";
import { readAll } from "@/lib/read-all";
import { loadSetlistSongs } from "@/lib/music/setlist-songs";

type Client = Awaited<ReturnType<typeof editorContext>>["client"];
const chunk = <T>(list: T[], size: number) =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) =>
    list.slice(i * size, (i + 1) * size),
  );

const setlistRows = z.array(z.object({ meeting_id: z.string() }));

/** The meetings whose Setlist the reader can open: the database answers a row
 * only for those. Null when it could not be read. */
async function openSetlists(client: Client, ids: string[]) {
  if (!ids.length) return null;
  const { data, error } = await client.rpc("repertoire_song_counts", {
    p_meetings: ids,
  });
  const parsed = error ? null : setlistRows.safeParse(data);
  return parsed?.success
    ? new Set(parsed.data.map((row) => row.meeting_id))
    : null;
}

// Reads as the signed-in editor: every table below keeps its own RLS, so this
// widens nothing. A failed read throws; the page shows its usual error.
export async function loadContentsByMeeting(
  client: Client,
  orgId: string,
  today: string,
  preachers: Map<string, string>,
) {
  // What does not depend on another answer is asked at once: each read that
  // waits for the previous one adds a whole round trip to the page.
  const [upcoming, past, series, messages, resources, songs] =
    await Promise.all([
      client
        .from("meetings")
        .select("id,title,date,status,series_id")
        .eq("org_id", orgId)
        .is("parent_meeting_id", null)
        .neq("status", "cancelled")
        .neq("status", "finished")
        .gte("date", today)
        .order("date")
        .limit(20),
      client
        .from("meetings")
        .select("id,title,date,status,series_id")
        .eq("org_id", orgId)
        .is("parent_meeting_id", null)
        .neq("status", "cancelled")
        .or(`date.lt.${today},status.eq.finished`)
        .order("date", { ascending: false })
        .limit(30),
      readAll(
        () => client.from("series").select("id,title").eq("org_id", orgId),
        ["id"],
      ),
      readAll(
        () =>
          client
            .from("messages")
            .select("id,title,slides_url")
            .eq("org_id", orgId),
        ["id"],
      ),
      readAll(
        () =>
          client
            .from("resources")
            .select("id,title,url,storage_path")
            .eq("org_id", orgId),
        ["id"],
      ),
      readAll(
        () => client.from("songs").select("id,lyrics").eq("org_id", orgId),
        ["id"],
      ),
    ]);
  if (
    upcoming.error ||
    past.error ||
    series.error ||
    messages.error ||
    resources.error ||
    songs.error
  )
    throw new Error("No se pudieron cargar las reuniones.");
  const meetings = [
    ...(upcoming.data ?? []),
    ...(past.data ?? []),
  ] as MeetingRow[];
  const ids = meetings.map((m) => m.id);
  const upcomingIds = new Set((upcoming.data ?? []).map((m) => m.id));
  const [revisions, setlist, openable] = await Promise.all([
    ids.length
      ? readAll(
          () =>
            client
              .from("meeting_revisions")
              .select("id,meeting_id,revision")
              .in("meeting_id", ids),
          ["id"],
        )
      : { data: [], error: null },
    ids.length ? loadSetlistSongs(client, orgId, { meetings: ids }) : [],
    // Only the upcoming ones link to their Setlist.
    openSetlists(client, [...upcomingIds]),
  ]);
  if (revisions.error) throw new Error("No se pudieron cargar las reuniones.");
  // Keep only the latest revision of each meeting before reading blocks.
  const latest = new Map<string, RevisionRow>();
  for (const r of (revisions.data ?? []) as RevisionRow[]) {
    const current = latest.get(r.meeting_id);
    if (!current || r.revision > current.revision) latest.set(r.meeting_id, r);
  }
  const revisionIds = [...latest.values()].map((r) => r.id);
  const blocks = revisionIds.length
    ? await readAll(
        () =>
          client
            .from("meeting_blocks")
            .select("id,revision_id,name")
            .in("revision_id", revisionIds),
        ["id"],
      )
    : { data: [], error: null };
  if (blocks.error) throw new Error("No se pudieron cargar las reuniones.");
  const blockRows = (blocks.data ?? []) as BlockRow[];
  const links = async (table: string, columns: string) => {
    const parts = await Promise.all(
      chunk(
        blockRows.map((b) => b.id),
        100,
      ).map((part) =>
        client
          .from(table as "block_songs")
          .select(columns)
          .in("block_id", part),
      ),
    );
    if (parts.some((p) => p.error))
      throw new Error("No se pudieron cargar las reuniones.");
    return parts.flatMap((p) => (p.data ?? []) as unknown as LinkRow[]);
  };
  const [blockSongs, blockAnnouncements, blockMessages, resourceLinks] =
    await Promise.all([
      links("block_songs", "block_id,song_id"),
      links("block_announcements", "block_id,announcement_id"),
      links("block_messages", "block_id,message_id"),
      links("resource_links", "block_id,resource_id"),
    ]);
  const setlistSongs = setlist && new Map<string, string[]>();
  for (const row of setlist ?? [])
    setlistSongs?.set(row.meeting_id, [
      ...(setlistSongs.get(row.meeting_id) ?? []),
      row.song_id,
    ]);
  const all = summarizeMeetings({
    meetings,
    revisions: (revisions.data ?? []) as RevisionRow[],
    blocks: blockRows,
    blockSongs,
    setlistSongs,
    blockAnnouncements,
    blockMessages,
    resourceLinks,
    series: series.data ?? [],
    messages: (messages.data ?? []) as MessageRow[],
    resources: (resources.data ?? []) as ResourceRow[],
    songs: (songs.data ?? []) as SongRow[],
    preachers,
  });
  const meetingOfRevision = new Map(
    [...latest.values()].map((r) => [r.id, r.meeting_id]),
  );
  const blockPlaces = new Map(
    blockRows.map((b) => [
      b.id,
      { meetingId: meetingOfRevision.get(b.revision_id)!, name: b.name },
    ]),
  );
  const used = (rows: LinkRow[], key: string) =>
    placesByItem(rows, key, blockPlaces, meetings);
  const seriesPlaces = new Map<string, UsePlace[]>();
  for (const m of [...meetings].sort((a, b) => a.date.localeCompare(b.date)))
    if (m.series_id)
      seriesPlaces.set(m.series_id, [
        ...(seriesPlaces.get(m.series_id) ?? []),
        { meetingId: m.id, title: m.title, date: m.date, activity: "" },
      ]);
  return {
    // Meetings of use per catalog item, for «Dónde se usa» on a computer.
    places: {
      series: seriesPlaces,
      messages: used(blockMessages, "message_id"),
      resources: used(resourceLinks, "resource_id"),
      announcements: used(blockAnnouncements, "announcement_id"),
    },
    upcoming: all
      .filter((m) => upcomingIds.has(m.id))
      .map((m) => ({ ...m, opensSetlist: openable?.has(m.id) })),
    past: all.filter((m) => !upcomingIds.has(m.id)),
    // Dates of use per catalog item, for «Usada en…».
    usage: (() => {
      const dateOf = new Map(meetings.map((m) => [m.id, m.date]));
      const meetingOfBlock = new Map(
        blockRows.map((b) => {
          const revision = [...latest.values()].find(
            (r) => r.id === b.revision_id,
          );
          return [b.id, revision ? dateOf.get(revision.meeting_id) : undefined];
        }),
      );
      const collect = (rows: LinkRow[], key: string) => {
        const map = new Map<string, string[]>();
        for (const row of rows) {
          const date = meetingOfBlock.get(row.block_id);
          if (date) map.set(row[key], [...(map.get(row[key]) ?? []), date]);
        }
        return map;
      };
      return {
        messages: collect(blockMessages, "message_id"),
        resources: collect(resourceLinks, "resource_id"),
        announcements: collect(blockAnnouncements, "announcement_id"),
        songs: setlist
          ? setlist.reduce(
              (map, row) =>
                map.set(row.song_id, [
                  ...(map.get(row.song_id) ?? []),
                  dateOf.get(row.meeting_id) ?? row.meeting_date,
                ]),
              new Map<string, string[]>(),
            )
          : collect(blockSongs, "song_id"),
        series: (() => {
          const map = new Map<string, string[]>();
          for (const m of meetings)
            if (m.series_id)
              map.set(m.series_id, [...(map.get(m.series_id) ?? []), m.date]);
          return map;
        })(),
      };
    })(),
  };
}
