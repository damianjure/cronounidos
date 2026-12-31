import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { loadContentsByMeeting } from "@/lib/contents/load";

const uid = (n: number) =>
  `80000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [MEETING, REVISION, BLOCK, SERIES, RESOURCE] = [1, 2, 3, 4, 5].map(uid);

const tables: Record<string, unknown[]> = {
  meetings: [
    {
      id: MEETING,
      title: "Reunión ficticia",
      date: "2030-01-06",
      status: "published",
      series_id: SERIES,
    },
  ],
  meeting_revisions: [{ id: REVISION, meeting_id: MEETING, revision: 1 }],
  meeting_blocks: [{ id: BLOCK, revision_id: REVISION, name: "Anuncios" }],
  resource_links: [{ block_id: BLOCK, resource_id: RESOURCE }],
};

it("names the meeting and activity of each use, for «Dónde se usa»", async () => {
  const from = (table: string) => {
    let past = false;
    const answer = () => ({
      data: past ? [] : (tables[table] ?? []),
      error: null,
    });
    const chain: Record<string, unknown> = {
      then: (done: (v: unknown) => unknown) => done(answer()),
    };
    for (const k of [
      "select",
      "eq",
      "is",
      "neq",
      "gte",
      "order",
      "limit",
      "in",
    ])
      chain[k] = () => chain;
    chain.range = () => chain;
    chain.gt = () => chain;
    chain.lt = () => {
      past = true;
      return chain;
    };
    return chain;
  };
  const rpc = async () => ({ data: [], error: null });
  const read = await loadContentsByMeeting(
    { from, rpc } as never,
    "org",
    "2030-01-01",
    new Map(),
  );
  const place = {
    meetingId: MEETING,
    title: "Reunión ficticia",
    date: "2030-01-06",
  };
  expect(read.places.resources.get(RESOURCE)).toEqual([
    { ...place, activity: "Anuncios" },
  ]);
  expect(read.places.series.get(SERIES)).toEqual([{ ...place, activity: "" }]);
});
