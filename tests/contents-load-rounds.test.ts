import { expect, it, vi } from "vitest";

// Every round trip that waits for another adds its full delay to Contenidos.
vi.mock("server-only", () => ({}));
import { loadContentsByMeeting } from "@/lib/contents/load";

const uid = (n: number) =>
  `80000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [NEXT, OLD] = [uid(1), uid(2)];
const meeting = (id: string, date: string) => ({
  id,
  title: `Reunión ${date}`,
  date,
  status: "published",
  series_id: uid(20),
});
const tables: Record<string, unknown[]> = {
  meeting_revisions: [
    { id: uid(11), meeting_id: NEXT, revision: 1 },
    { id: uid(12), meeting_id: OLD, revision: 1 },
  ],
  meeting_blocks: [
    { id: uid(13), revision_id: uid(11), name: "Mensaje" },
    { id: uid(14), revision_id: uid(12), name: "Mensaje" },
  ],
  block_messages: [{ block_id: uid(13), message_id: uid(30) }],
  series: [{ id: uid(20), title: "Serie ficticia" }],
  messages: [{ id: uid(30), title: "Mensaje ficticio", slides_url: null }],
};

/** Runs the loader answering the requests in rounds: a round is everything
 * asked without waiting for another answer. */
async function run(failing?: string) {
  let waiting: { name: string; answer: () => void }[] = [];
  const ask = (name: string, data: unknown) =>
    new Promise((ok) =>
      waiting.push({
        name,
        answer: () =>
          ok(
            name === failing
              ? { data: null, error: { message: "x" } }
              : { data, error: null },
          ),
      }),
    );
  const from = (table: string) => {
    let past = false;
    const chain: Record<string, unknown> = new Proxy(
      {},
      {
        get: (_t, key) => {
          if (key === "then")
            return (ok: (v: unknown) => unknown, no: () => unknown) =>
              ask(
                table,
                table === "meetings"
                  ? past
                    ? [meeting(OLD, "2026-12-20")]
                    : [meeting(NEXT, "2027-01-03")]
                  : (tables[table] ?? []),
              ).then(ok, no);
          return () => {
            if (key === "lt") past = true;
            return chain;
          };
        },
      },
    );
    return chain;
  };
  const client = {
    from,
    rpc: (name: string) => ask(name, []),
  } as unknown as Parameters<typeof loadContentsByMeeting>[0];
  const settled = { done: false };
  const result = loadContentsByMeeting(
    client,
    uid(9),
    "2026-12-29",
    new Map(),
  ).finally(() => (settled.done = true));
  result.catch(() => {});
  const rounds: string[][] = [];
  for (;;) {
    await new Promise((ok) => setImmediate(ok));
    if (settled.done || !waiting.length) break;
    const now = waiting;
    waiting = [];
    rounds.push(now.map((request) => request.name).sort());
    for (const request of now) request.answer();
  }
  return { rounds, result };
}

it("asks at once for whatever does not depend on another answer", async () => {
  const { rounds, result } = await run();
  expect(rounds).toEqual([
    ["meetings", "meetings", "messages", "resources", "series", "songs"],
    ["meeting_revisions", "repertoire_song_counts", "setlist_songs"],
    ["meeting_blocks"],
    ["block_announcements", "block_messages", "block_songs", "resource_links"],
  ]);
  const { upcoming, past, usage } = await result;
  expect(upcoming.map((m) => m.id)).toEqual([NEXT]);
  expect(past.map((m) => m.id)).toEqual([OLD]);
  expect(usage.messages.get(uid(30))).toEqual(["2027-01-03"]);
  expect(usage.series.get(uid(20))).toEqual(["2027-01-03", "2026-12-20"]);
});

it.each([
  "meetings",
  "meeting_revisions",
  "meeting_blocks",
  "block_songs",
  "series",
])("a failed read of %s still stops the page", async (table) => {
  const { result } = await run(table);
  await expect(result).rejects.toThrow("No se pudieron cargar las reuniones.");
});
