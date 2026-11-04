import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(url);
  },
}));
import { removeSong } from "@/app/(interno)/repertorio/[id]/actions";
import { markPrepared } from "@/app/(interno)/material/[id]/actions";
const meeting = "11111111-1111-4111-8111-111111111111";
const song = "22222222-2222-4222-8222-222222222222";
function form(version: string | null) {
  const f = new FormData();
  f.set("meetingId", meeting);
  f.set("songId", song);
  if (version !== null) f.set("expectedVersion", version);
  return f;
}
beforeEach(() => {
  vi.clearAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockImplementation(async (fn: string) =>
    fn === "get_repertoire"
      ? {
          error: null,
          data: {
            scope: "music",
            version: 2,
            locked: false,
            canWrite: true,
            canShare: true,
            blocks: [],
            items: [],
          },
        }
      : { error: null },
  );
});
it.each(["1", null])(
  "does not silently refresh the version of a stale form (%s)",
  async (version) => {
    await expect(removeSong(form(version))).rejects.toThrow("?error=conflicto");
    expect(m.rpc).toHaveBeenCalledTimes(1);
  },
);
it("passes the rendered version to the database for a second concurrency check", async () => {
  await expect(removeSong(form("2"))).rejects.toThrow("?ok=quitada");
  expect(m.rpc).toHaveBeenCalledWith(
    "save_repertoire",
    expect.objectContaining({ p_expected_version: 2 }),
  );
});

it("sends the exact displayed material fingerprint", async () => {
  const f = form(null);
  f.set("blockKey", song);
  f.set("contentVersion", "a".repeat(32));
  await expect(markPrepared(f)).rejects.toThrow("?ok=preparado");
  expect(m.rpc).toHaveBeenCalledWith("mark_material_prepared", {
    p_meeting: meeting,
    p_block: song,
    p_expected_content: "a".repeat(32),
  });
});
it("does not mark prepared if the content version is missing", async () => {
  const f = form(null);
  f.set("blockKey", song);
  await expect(markPrepared(f)).rejects.toThrow("?error=datos");
  expect(m.rpc).not.toHaveBeenCalled();
});
