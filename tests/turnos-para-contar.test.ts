import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { isPendingCard, loadTurnsToCount } from "../src/lib/respuestas";

// Inicio only counts the turns: they come from the calendar it already read,
// never from one snapshot per meeting.
const id = (n: number) =>
  `64000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const row = (n: number, meeting: number, status: string) => ({
  assignment_id: id(n),
  meeting_id: id(meeting),
  title: `Reunión ${meeting}`,
  // 01:00 UTC is still the previous day in Buenos Aires.
  starts_at: "2099-02-08T01:00:00Z",
  ends_at: "2099-02-08T03:00:00Z",
  team: "Sonido",
  role: "FOH",
  activity: null,
  status,
});
const setup = (
  proposals: { data: unknown; error: unknown } = { data: [], error: null },
) => {
  const rpc = vi.fn(async () => proposals);
  return { rpc, client: { rpc } as never };
};
const ok = (data: unknown) => Promise.resolve({ data, error: null });

it("groups the rows by meeting and reads no meeting one by one", async () => {
  const { client, rpc } = setup();
  const read = await loadTurnsToCount(
    client,
    ok([row(1, 1, "confirmed"), row(2, 1, "unsure"), row(3, 2, "confirmed")]),
  );
  expect(read.failed).toBe(false);
  expect(read.meetings.map((m) => [m.title, m.own.length, m.date])).toEqual([
    ["Reunión 1", 2, "2099-02-07"],
    ["Reunión 2", 1, "2099-02-07"],
  ]);
  expect(read.meetings.filter(isPendingCard)).toHaveLength(1);
  expect(rpc.mock.calls).toEqual([["my_live_replacement_proposals"]]);
});

it("a failed or malformed calendar is a failure, never zero turns", async () => {
  const { client } = setup();
  const broken = Promise.resolve({ data: null, error: { message: "x" } });
  expect((await loadTurnsToCount(client, broken)).failed).toBe(true);
  expect((await loadTurnsToCount(client, ok([{ no: 1 }]))).failed).toBe(true);
});

it("a failed read of the replacements is reported apart", async () => {
  const { client } = setup({ data: null, error: { message: "x" } });
  const read = await loadTurnsToCount(client, ok([]));
  expect([read.failed, read.proposalsFailed]).toEqual([false, true]);
});
