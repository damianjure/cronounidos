import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  redirect: vi.fn((to: string) => {
    throw new Error(`redirect:${to}`);
  }),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
import { markLyricsReviewed } from "../src/app/(interno)/material/[id]/actions";

const MEETING = "30000000-0000-4000-8000-000000000001";
const SONG = "40000000-0000-4000-8000-000000000001";
const form = (via: string, all?: boolean) => {
  const f = new FormData();
  f.set("meetingId", MEETING);
  f.set("songId", SONG);
  f.set("via", via);
  if (all) f.set("all", "on");
  return f;
};
beforeEach(() => {
  vi.clearAllMocks();
  m.access.mockResolvedValue({ state: "approved", client: { rpc: m.rpc } });
  m.rpc.mockResolvedValue({ error: null });
});

it("marks only this meeting by default", async () => {
  await expect(markLyricsReviewed(form("reviewed"))).rejects.toThrow(
    `redirect:/material/${MEETING}?ok=letra-revisada`,
  );
  expect(m.rpc).toHaveBeenCalledWith("mark_lyrics_reviewed", {
    p_meeting: MEETING,
    p_song: SONG,
    p_via: "reviewed",
  });
});

it("with «también en las otras reuniones» marks the song everywhere", async () => {
  await expect(markLyricsReviewed(form("propresenter", true))).rejects.toThrow(
    `redirect:/material/${MEETING}?ok=letra-todas`,
  );
  expect(m.rpc).toHaveBeenCalledTimes(1);
  expect(m.rpc).toHaveBeenCalledWith("mark_lyrics_reviewed_everywhere", {
    p_song: SONG,
    p_via: "propresenter",
  });
});

it("still refuses an unknown way of marking", async () => {
  await expect(markLyricsReviewed(form("not_required", true))).rejects.toThrow(
    "error=datos",
  );
  expect(m.rpc).not.toHaveBeenCalled();
});
