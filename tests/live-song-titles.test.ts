import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rpc: vi.fn(), order: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({
    state: "approved",
    client: {
      rpc: m.rpc,
      from: () => ({ select: () => ({ eq: () => ({ order: m.order }) }) }),
    },
  }),
}));
import { loadBlockSongTitles } from "@/lib/live/mine";

// «Mi parte» (29/12/2026): the Setlist is the only list. Fictitious data.
const block = "60000000-0000-4000-8000-000000000001";
const meeting = "60000000-0000-4000-8000-000000000002";
const view = (over: object) => ({
  date: "2026-12-20",
  hasBlock: false,
  shared: { shared: true, version: 1, sharedAt: "2026-12-18T10:00:00Z" },
  source: "shared",
  songs: [],
  ...over,
});
beforeEach(() => {
  m.order.mockResolvedValue({
    data: [{ songs: { title: "Del programa" } }],
    error: null,
  });
});

it("reads the programme's songs only while they count", async () => {
  m.rpc.mockResolvedValue({ data: view({ programSongs: true }), error: null });
  expect(await loadBlockSongTitles(block, meeting)).toEqual(["Del programa"]);
  // Removed from the Setlist, which was saved and shared: it does not come back.
  m.rpc.mockResolvedValue({ data: view({ programSongs: false }), error: null });
  expect(await loadBlockSongTitles(block, meeting)).toEqual([]);
});
