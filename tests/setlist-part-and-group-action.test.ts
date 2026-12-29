import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rpc: vi.fn(), view: {} as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(url);
  },
}));
import {
  saveGroupSong,
  saveSongToneVoices,
} from "../src/app/(interno)/repertorio/[id]/actions";

const uid = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [meeting, song, other, block, part] = [1, 2, 3, 5, 7].map(uid);
const form = (values: Record<string, string>) => {
  const data = new FormData();
  data.set("meetingId", meeting);
  for (const [k, v] of Object.entries(values)) data.set(k, v);
  return data;
};
const saved = () =>
  m.rpc.mock.calls.find(([name]) => name === "save_repertoire")?.[1].p_items;

beforeEach(() => {
  m.rpc.mockReset();
  m.rpc.mockImplementation(async (name: string) => ({
    data:
      name === "get_repertoire"
        ? {
            scope: "music",
            version: 4,
            locked: false,
            canWrite: true,
            canShare: true,
            blocks: [],
            items: [
              { songId: song, title: "A", blockKey: block, position: 0 },
              {
                songId: other,
                title: "B",
                blockKey: block,
                position: 1,
                partKey: part,
              },
            ],
          }
        : null,
    error: null,
  }));
});

describe("«En qué parte se toca», in the Setlist", () => {
  const base = { songId: song, expectedVersion: "4", key: "" };
  it("saves the part and keeps the ones of the other songs", async () => {
    await expect(saveSongToneVoices(form({ ...base, part }))).rejects.toThrow(
      "ok=tono-voces",
    );
    expect(saved()).toEqual([
      { songId: song, blockKey: block, partKey: part },
      { songId: other, blockKey: block, partKey: part },
    ]);
  });
  it("clears it with «Toda la actividad»", async () => {
    await expect(
      saveSongToneVoices(form({ ...base, songId: other, part: "" })),
    ).rejects.toThrow("ok=tono-voces");
    expect(saved()[1]).toEqual({
      songId: other,
      blockKey: block,
      partKey: null,
    });
  });
  it("does not save the list when nothing changed", async () => {
    await expect(saveSongToneVoices(form(base))).rejects.toThrow("ok=");
    expect(saved()).toBeUndefined();
  });
});

describe("«Grupos y especiales»", () => {
  it("adds a song without its lyrics and says they are missing", async () => {
    await expect(
      saveGroupSong(form({ blockKey: block, title: " Himno ", lyrics: "" })),
    ).rejects.toThrow("ok=grupo-sin-letra");
    expect(m.rpc).toHaveBeenCalledWith("add_material_note", {
      p_meeting: meeting,
      p_block: block,
      p_title: "Himno",
      p_lyrics: "",
    });
  });
  it("completes the one already there", async () => {
    await expect(
      saveGroupSong(
        form({
          noteId: uid(20),
          version: "visto",
          title: "Himno",
          lyrics: "Letra",
        }),
      ),
    ).rejects.toThrow(/ok=grupo$/);
    expect(m.rpc).toHaveBeenCalledWith("update_material_note", {
      p_note: uid(20),
      p_title: "Himno",
      p_lyrics: "Letra",
      p_expected: "visto",
    });
  });
  it("says when somebody else changed it, and keeps what was typed", async () => {
    m.rpc.mockResolvedValueOnce({
      data: null,
      error: { code: "CU402", message: "Material version conflict" },
    });
    const result = await saveGroupSong(
      form({ noteId: uid(20), version: "vieja", title: "Himno", lyrics: "" }),
    );
    expect(result).toEqual({
      message: expect.stringContaining("cambió desde que abriste la pantalla"),
    });
  });
  it("wants a title and an activity before asking the database", async () => {
    for (const values of [
      { blockKey: block, title: " " },
      { blockKey: "", title: "Himno" },
    ])
      expect(await saveGroupSong(form(values))).toHaveProperty("message");
    expect(m.rpc).not.toHaveBeenCalled();
  });
});
