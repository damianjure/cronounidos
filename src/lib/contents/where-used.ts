import type { CatalogKind } from "@/lib/editor/catalog-input";
import { shortDateLabel } from "@/lib/date-label";

type Place = { title: string; date: string };
// Only what the lookup needs from the signed-in client; RLS applies as usual.
type Client = {
  from: (table: string) => unknown;
  /** The meetings that have the song in their Setlist. */
  setlistMeetings?: () => Promise<
    { id: string; title: string; date: string }[]
  >;
};
type Rows = PromiseLike<{ data: unknown[] | null; error: unknown }>;
type Query = {
  select: (columns: string) => Query & Rows;
  eq: (column: string, value: string) => Query & Rows;
  in: (column: string, values: string[]) => Query & Rows;
  limit: (n: number) => Query & Rows;
};

const SHOWN = 3;

/** «Reunión general (27 dic), Otra (3 ene) y 1 más», or null when there is none. */
export function placesText(places: Place[]): string | null {
  if (!places.length) return null;
  const shown = places
    .slice(0, SHOWN)
    .map((p) => `${p.title} (${shortDateLabel(p.date)})`)
    .join(", ");
  const more = places.length - SHOWN;
  if (more <= 0)
    return places.length > 1 ? shown.replace(/, ([^,]*)$/, " y $1") : shown;
  return `${shown} y ${more} más`;
}

const links: Record<
  Exclude<CatalogKind, "series">,
  { table: string; column: string }
> = {
  songs: { table: "block_songs", column: "song_id" },
  announcements: { table: "block_announcements", column: "announcement_id" },
  messages: { table: "block_messages", column: "message_id" },
  resources: { table: "resource_links", column: "resource_id" },
};

async function rows(query: Query & Rows): Promise<Record<string, string>[]> {
  const { data, error } = await query;
  if (error) throw new Error("lookup failed");
  return (data ?? []) as Record<string, string>[];
}

/**
 * Where a catalog item is used, for «El recurso está en uso en …». Follows the
 * link table to the block, its revision and the meeting. A series is used by
 * its meetings and by the messages that name it.
 */
export async function whereUsed(
  client: Client,
  kind: CatalogKind,
  id: string,
): Promise<string | null> {
  const table = (name: string) => client.from(name) as Query;
  if (kind === "series") {
    const meetings = await rows(
      table("meetings").select("id,title,date").eq("series_id", id).limit(10),
    );
    const messages = await rows(
      table("messages").select("id,title").eq("series_id", id).limit(10),
    );
    const places = placesText(
      meetings.map((m) => ({ title: m.title, date: m.date })),
    );
    const names = messages.map((m) => `«${m.title}»`);
    return (
      [places, names.length ? `mensaje ${names.join(", ")}` : null]
        .filter(Boolean)
        .join(" y ") || null
    );
  }
  const inSetlists =
    kind === "songs" ? ((await client.setlistMeetings?.()) ?? []) : [];
  const { table: linkTable, column } = links[kind];
  const linked = await linkedMeetings(table, linkTable, column, id);
  const places = new Map([...linked, ...inSetlists].map((m) => [m.id, m]));
  return placesText(
    [...places.values()]
      .map((m) => ({ title: m.title, date: m.date }))
      .sort((a, b) => a.date.localeCompare(b.date)),
  );
}

async function linkedMeetings(
  table: (name: string) => Query,
  linkTable: string,
  column: string,
  id: string,
) {
  const blockIds = [
    ...new Set(
      (
        await rows(table(linkTable).select("block_id").eq(column, id).limit(50))
      ).map((r) => r.block_id),
    ),
  ];
  if (!blockIds.length) return [];
  const blocks = await rows(
    table("meeting_blocks").select("id,revision_id").in("id", blockIds),
  );
  const revisionIds = [...new Set(blocks.map((b) => b.revision_id))];
  if (!revisionIds.length) return [];
  const revisions = await rows(
    table("meeting_revisions").select("id,meeting_id").in("id", revisionIds),
  );
  const meetingIds = [...new Set(revisions.map((r) => r.meeting_id))];
  if (!meetingIds.length) return [];
  return (await rows(
    table("meetings").select("id,title,date").in("id", meetingIds),
  )) as { id: string; title: string; date: string }[];
}
