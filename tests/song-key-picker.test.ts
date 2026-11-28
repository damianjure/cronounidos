import { createElement } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";

const m = vi.hoisted(() => ({ rpc: vi.fn(), access: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(url);
  },
}));
import {
  MeetingSongChart,
  SongChart,
} from "../src/components/songs/song-chart";
import { SongKeyPicker } from "../src/components/songs/song-key-picker";
import { saveSongKey } from "@/app/(interno)/repertorio/[id]/actions";
import { SONG_KEYS } from "../src/lib/chords";

const meeting = "11111111-1111-4111-8111-111111111111";
const song = "22222222-2222-4222-8222-222222222222";
const other = "33333333-3333-4333-8333-333333333333";
const block = "44444444-4444-4444-8444-444444444444";
const html = async (node: React.ReactNode) => {
  const { prelude } = await prerender(node);
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};

// 7.4 · El repertorio de la reunión elige el tono y dibuja el cifrado
// transportado (DECISIONS 25/11/2026).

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
            version: 3,
            locked: false,
            canWrite: true,
            canShare: true,
            blocks: [],
            items: [
              {
                songId: song,
                title: "Cuán grande es Él",
                artist: null,
                lyrics: null,
                blockKey: block,
                position: 0,
                key: "C",
                chords: null,
                chordsKey: null,
                notes: null,
              },
              {
                songId: other,
                title: "Otra canción",
                artist: null,
                lyrics: null,
                blockKey: block,
                position: 1,
                key: "G",
                chords: null,
                chordsKey: null,
                notes: null,
              },
            ],
          },
        }
      : { error: null },
  );
});

it("el selector de tono ofrece los mismos tonos de siempre y marca el elegido", async () => {
  const out = await html(
    createElement(SongKeyPicker, {
      songId: song,
      meetingId: meeting,
      version: 3,
      current: "D",
    }),
  );
  expect(out).toContain("Tono de esta reunión");
  expect(out).toContain('<option value="">Sin tono</option>');
  for (const key of SONG_KEYS) expect(out).toContain(`<option value="${key}"`);
  expect(out).toContain('<option value="D" selected="">D</option>');
  expect(out).toContain("Guardar tono");
  expect(out).toContain(`name="songId" value="${song}"`);
  expect(out).toContain(`name="meetingId" value="${meeting}"`);
  expect(out).toContain('name="expectedVersion" value="3"');
});

it("el cifrado de la reunión sale transportado al tono elegido", async () => {
  const out = await html(
    createElement(MeetingSongChart, {
      chords: "# Intro\n[C] [G] [Am] [F]\n# Verso 1\n[C]Cuán grande es [G]Él",
      chordsKey: "C",
      meetingKey: "D",
    }),
  );
  expect(out).toContain("Intro");
  expect(out).toContain("Verso 1");
  expect(out).toContain("[D] [A] [Bm] [G]");
  expect(out).toContain("[D]Cuán grande es [A]Él");
  expect(out).not.toContain("[C] [G] [Am] [F]");
});

it("sin tono en la reunión el cifrado queda como está, sin aviso", async () => {
  const out = await html(
    createElement(MeetingSongChart, {
      chords: "[C]Hola",
      chordsKey: "C",
      meetingKey: null,
    }),
  );
  expect(out).toContain("[C]Hola");
  expect(out).not.toContain("Falta el tono");
});

it("si falta el tono escrito de la canción lo dice y no inventa el transporte", async () => {
  const out = await html(
    createElement(MeetingSongChart, {
      chords: "[C]Hola",
      chordsKey: null,
      meetingKey: "D",
    }),
  );
  expect(out).toContain("[C]Hola");
  expect(out).toContain("Falta el tono en que está escrito el cifrado");
});

it("sin cifrado no dibuja nada", async () => {
  expect(
    await html(createElement(SongChart, { sections: [], notice: null })),
  ).toBe("");
});

it("guardar el tono usa el mismo camino del repertorio y no toca las otras canciones", async () => {
  const form = new FormData();
  form.set("meetingId", meeting);
  form.set("songId", song);
  form.set("key", "Bb");
  form.set("expectedVersion", "3");
  await expect(saveSongKey(form)).rejects.toThrow("?ok=tono");
  expect(m.rpc).toHaveBeenCalledWith("save_repertoire", {
    p_meeting: meeting,
    p_items: [
      { songId: song, blockKey: block, key: "Bb" },
      { songId: other, blockKey: block, key: "G" },
    ],
    p_playlist: null,
    p_expected_version: 3,
  });
});

it("un tono que no existe no se guarda: vuelve con error y sin llamar a la base", async () => {
  const form = new FormData();
  form.set("meetingId", meeting);
  form.set("songId", song);
  form.set("key", "H");
  form.set("expectedVersion", "3");
  await expect(saveSongKey(form)).rejects.toThrow("?error=tono");
  expect(m.rpc).not.toHaveBeenCalledWith("save_repertoire", expect.anything());
});

it("se puede dejar la reunión sin tono", async () => {
  const form = new FormData();
  form.set("meetingId", meeting);
  form.set("songId", song);
  form.set("key", "");
  form.set("expectedVersion", "3");
  await expect(saveSongKey(form)).rejects.toThrow("?ok=tono");
  expect(m.rpc).toHaveBeenCalledWith(
    "save_repertoire",
    expect.objectContaining({
      p_items: [
        { songId: song, blockKey: block },
        { songId: other, blockKey: block, key: "G" },
      ],
    }),
  );
});
