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
function form(version: string | null, confirmed = true) {
  const f = new FormData();
  if (confirmed) f.set("confirmed", "1");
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
it("refuses to remove a song without the confirmation", async () => {
  await expect(removeSong(form("2", false))).rejects.toThrow(
    "?error=confirmar",
  );
  expect(m.rpc).not.toHaveBeenCalled();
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

// V2 E20 T9 (S8): agregar canción con resultado parcial, repetida y sin letra.
import { addSong } from "@/app/(interno)/repertorio/[id]/actions";
const block = "33333333-3333-4333-8333-333333333333";
const created = "44444444-4444-4444-8444-444444444444";
function addForm(extra: Record<string, string>) {
  const f = new FormData();
  f.set("meetingId", meeting);
  f.set("expectedVersion", "2");
  f.set("blockKey", block);
  for (const [k, v] of Object.entries(extra)) f.set(k, v);
  return f;
}
const view = (items: object[]) => ({
  error: null,
  data: {
    scope: "music",
    version: 2,
    locked: false,
    canWrite: true,
    canShare: true,
    blocks: [],
    items,
  },
});
it("si se guardó en la biblioteca pero falló agregarla, informa el resultado parcial y la canción", async () => {
  m.rpc.mockImplementation(async (fn: string) => {
    if (fn === "get_repertoire") return view([]);
    if (fn === "add_library_song") return { data: created, error: null };
    return { error: { message: "boom" } };
  });
  await expect(
    addSong(addForm({ title: "Canción nueva", tag: "music" })),
  ).rejects.toThrow(`?error=parcial&song=${created}&block=${block}`);
  expect(
    m.rpc.mock.calls.filter(([fn]) => fn === "add_library_song"),
  ).toHaveLength(1);
});
it("«Reintentar agregar» usa la canción ya creada y no crea otra", async () => {
  await expect(addSong(addForm({ songId: created }))).rejects.toThrow(
    "?ok=agregada",
  );
  expect(m.rpc.mock.calls.map(([fn]) => fn)).not.toContain("add_library_song");
  expect(m.rpc).toHaveBeenCalledWith(
    "save_repertoire",
    expect.objectContaining({
      p_items: [{ songId: created, blockKey: block }],
    }),
  );
});
it("avisa si la canción ya está en el repertorio, sin agregarla otra vez", async () => {
  m.rpc.mockImplementation(async (fn: string) =>
    fn === "get_repertoire"
      ? view([{ songId: created, title: "x", blockKey: block, position: 0 }])
      : { error: null },
  );
  await expect(addSong(addForm({ songId: created }))).rejects.toThrow(
    "?error=repetida",
  );
  expect(m.rpc.mock.calls.map(([fn]) => fn)).not.toContain("save_repertoire");
});
it("avisa sin impedir cuando la canción agregada no tiene letra", async () => {
  let saved = false;
  m.rpc.mockImplementation(async (fn: string) => {
    if (fn === "save_repertoire") {
      saved = true;
      return { error: null };
    }
    return view(
      saved
        ? [
            {
              songId: created,
              title: "x",
              blockKey: block,
              position: 0,
              lyrics: null,
            },
          ]
        : [],
    );
  });
  await expect(addSong(addForm({ songId: created }))).rejects.toThrow(
    "?ok=agregada-sin-letra",
  );
});

// V2 E20 T7: marcas de revisión de letra de Multimedia.
import { markLyricsReviewed } from "@/app/(interno)/material/[id]/actions";
function reviewForm(via: string) {
  const f = new FormData();
  f.set("meetingId", meeting);
  f.set("songId", song);
  f.set("via", via);
  return f;
}
it.each([
  ["reviewed", "?ok=letra-revisada"],
  ["propresenter", "?ok=letra-propresenter"],
])("«%s» llama a la base con la marca elegida", async (via, url) => {
  await expect(markLyricsReviewed(reviewForm(via))).rejects.toThrow(url);
  expect(m.rpc).toHaveBeenCalledWith("mark_lyrics_reviewed", {
    p_meeting: meeting,
    p_song: song,
    p_via: via,
  });
});
it("no ofrece «no requiere actualización»", async () => {
  await expect(markLyricsReviewed(reviewForm("not_required"))).rejects.toThrow(
    "?error=datos",
  );
  expect(m.rpc).not.toHaveBeenCalled();
});
