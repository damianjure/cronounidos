import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  next: vi.fn(),
  redirect: vi.fn((to: string) => {
    throw new Error(`redirect:${to}`);
  }),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  redirect: m.redirect,
  RedirectType: { replace: "replace" },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/music/next-meeting", () => ({ findNextMusicMeeting: m.next }));
import { addSongToNextMeeting } from "../src/app/(interno)/canciones/actions";

const SONG = "40000000-0000-4000-8000-000000000001";
const OTHER = "40000000-0000-4000-8000-000000000002";
const MEETING = "a0000000-0000-4000-8000-000000000001";
const BLOCK = "b0000000-0000-4000-8000-000000000001";
const form = (songId = SONG) => {
  const f = new FormData();
  f.set("songId", songId);
  return f;
};
const view = {
  scope: "music",
  version: 4,
  playlist: null,
  locked: false,
  canWrite: true,
  canShare: false,
  blocks: [{ blockKey: BLOCK, name: "Alabanza" }],
  items: [
    { songId: OTHER, title: "Otra", blockKey: BLOCK, position: 0, key: "G" },
  ],
};
beforeEach(() => {
  vi.clearAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.next.mockResolvedValue({
    id: MEETING,
    title: "Reunión",
    date: "2026-12-06",
    version: 4,
    blockKey: BLOCK,
    songIds: new Set([OTHER]),
  });
  m.rpc.mockImplementation(async (name: string) =>
    name === "get_repertoire"
      ? { data: view, error: null }
      : { data: null, error: null },
  );
});

it("agrega la canción al primer bloque, conserva lo que ya había y manda la versión leída", async () => {
  await expect(addSongToNextMeeting(form())).rejects.toThrow(
    `redirect:/canciones?ok=agregada-reunion&reunion=${MEETING}&agregada=${SONG}`,
  );
  const save = m.rpc.mock.calls.find((c) => c[0] === "save_repertoire")!;
  expect(save[1]).toMatchObject({ p_meeting: MEETING, p_expected_version: 4 });
  expect(JSON.stringify(save[1].p_items)).toContain(SONG);
  expect(JSON.stringify(save[1].p_items)).toContain(OTHER);
});

it("la reunión sale del servidor: un meetingId del formulario no se usa", async () => {
  const f = form();
  f.set("meetingId", "a0000000-0000-4000-8000-0000000000ff");
  await expect(addSongToNextMeeting(f)).rejects.toThrow("ok=agregada-reunion");
  const save = m.rpc.mock.calls.find((c) => c[0] === "save_repertoire")!;
  expect(save[1].p_meeting).toBe(MEETING);
});

it("sin reunión editable avisa y no guarda", async () => {
  m.next.mockResolvedValue(null);
  await expect(addSongToNextMeeting(form())).rejects.toThrow(
    "redirect:/canciones?error=sin-reunion",
  );
  expect(m.rpc).not.toHaveBeenCalled();
});

it("una canción que ya está no se agrega otra vez", async () => {
  await expect(addSongToNextMeeting(form(OTHER))).rejects.toThrow(
    "redirect:/canciones?error=repetida",
  );
  expect(m.rpc).not.toHaveBeenCalled();
});

it("un conflicto de versión se informa", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "get_repertoire"
      ? { data: view, error: null }
      : { data: null, error: { message: "Version conflict" } },
  );
  await expect(addSongToNextMeeting(form())).rejects.toThrow(
    /redirect:\/canciones\?error=/,
  );
});

it("un identificador inválido se rechaza sin tocar la base", async () => {
  await expect(addSongToNextMeeting(form("nope"))).rejects.toThrow(
    "redirect:/canciones?error=datos",
  );
  expect(m.rpc).not.toHaveBeenCalled();
});

// 31/12/2026 · On a computer another song may be open beside the list.
it("con otra canción abierta al lado, la deja abierta con su página", async () => {
  const f = form();
  f.set("abierta", OTHER);
  f.set("keep_page", "2");
  await expect(addSongToNextMeeting(f)).rejects.toThrow(
    `redirect:/recursos?tab=canciones&page=2&song=${OTHER}&ok=agregada-reunion&reunion=${MEETING}&agregada=${SONG}`,
  );
  f.set("abierta", "//otro.sitio");
  await expect(addSongToNextMeeting(f)).rejects.toThrow(
    "redirect:/canciones?ok=",
  );
});
