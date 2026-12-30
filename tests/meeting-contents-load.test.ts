import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));

import { loadMeetingContents } from "../src/lib/meeting-nav";

// Etapa A (simplificar por rol): the tab of your team is yours and readable
// even when empty; the shortcuts of Inicio keep the rule «solo si hay algo».

const id = "11111111-1111-4111-8111-111111111111";
const org = "88888888-8888-4888-8888-888888888888";
const MUSIC = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const MEDIA = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const SOUND = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const ok = (data: unknown) => ({ data, error: null });
const fail = { data: null, error: { message: "boom" } };
const emptyMaterial = { locked: false, blocks: [] };
const fullMaterial = {
  locked: false,
  blocks: [
    {
      blockKey: "99999999-9999-4999-8999-999999999999",
      name: "Alabanza",
      state: "new",
      contentVersion: "0".repeat(32),
      preparedAt: null,
      songs: [{ songId: id, title: "Canción", lyrics: null }],
      notes: [],
    },
  ],
};

let answers: Record<string, unknown>;
const as = (teams: [string, string][], pastor = false) =>
  m.access.mockResolvedValue({
    state: "approved",
    orgId: org,
    user: { id: "user" },
    client: {
      from: (table: string) => ({
        select: () => ({
          eq: () => ({
            eq: () =>
              Promise.resolve(
                ok(
                  table === "pastor_access"
                    ? pastor
                      ? [{ user_id: "user" }]
                      : []
                    : teams.map(([team_id, area_key]) => ({
                        team_id,
                        teams: { area_key },
                      })),
                ),
              ),
          }),
        }),
      }),
      rpc: m.rpc,
    },
  });
beforeEach(() => {
  vi.resetAllMocks();
  answers = {
    my_team_functions: ok([]),
    lyrics_review_status: { data: null, error: { code: "42501" } },
    list_block_links: ok([]),
  };
  m.rpc.mockImplementation((name: string) =>
    Promise.resolve(answers[name] ?? ok(null)),
  );
});

it("empty meeting + Música: the tab is there, the shortcut is not", async () => {
  as([[MUSIC, "music"]]);
  answers.repertoire_song_counts = ok([{ meeting_id: id, songs: 0 }]);
  const read = await loadMeetingContents(id);
  expect(read.tabs).toEqual(["musica"]);
  expect(read.shortcuts).toEqual([]);
});

it("empty meeting + Multimedia: the tab is there, the shortcut is not", async () => {
  as([[MEDIA, "multimedia"]]);
  answers.get_material = ok(emptyMaterial);
  const read = await loadMeetingContents(id);
  expect(read.tabs).toEqual(["material"]);
  expect(read.shortcuts).toEqual([]);
});

it("songs null and 0 both mean readable; a song also gives the shortcut", async () => {
  as([[MUSIC, "music"]]);
  answers.repertoire_song_counts = ok([{ meeting_id: id, songs: null }]);
  expect((await loadMeetingContents(id)).tabs).toEqual(["musica"]);
  answers.repertoire_song_counts = ok([{ meeting_id: id, songs: 2 }]);
  expect(await loadMeetingContents(id)).toEqual({
    tabs: ["musica"],
    shortcuts: ["musica"],
  });
});

it("the Pastor gets Música once the setlist was shared, and no shortcut", async () => {
  as([], true);
  answers.repertoire_song_counts = ok([
    { meeting_id: id, songs: 2, shared: true },
  ]);
  expect(await loadMeetingContents(id)).toEqual({
    tabs: ["musica"],
    shortcuts: [],
  });
  answers.repertoire_song_counts = ok([
    { meeting_id: id, songs: null, shared: false },
  ]);
  expect((await loadMeetingContents(id)).tabs).toEqual([]);
  answers.repertoire_song_counts = ok([]);
  expect((await loadMeetingContents(id)).tabs).toEqual([]);
});

it("nobody else gets Música for a shared setlist", async () => {
  as([[SOUND, "sound"]]);
  answers.repertoire_song_counts = ok([
    { meeting_id: id, songs: 2, shared: true },
  ]);
  expect((await loadMeetingContents(id)).tabs).toEqual([]);
  expect(m.rpc).not.toHaveBeenCalledWith(
    "repertoire_song_counts",
    expect.anything(),
  );
});

it("no row for the meeting: no Música tab", async () => {
  as([[MUSIC, "music"]]);
  answers.repertoire_song_counts = ok([]);
  expect(await loadMeetingContents(id)).toEqual({ tabs: [], shortcuts: [] });
});

it("a failed read draws no tab, for songs and for material", async () => {
  as([[MUSIC, "music"]]);
  answers.repertoire_song_counts = fail;
  expect(await loadMeetingContents(id)).toEqual({ tabs: [], shortcuts: [] });
  as([[MEDIA, "multimedia"]]);
  answers.get_material = fail;
  expect(await loadMeetingContents(id)).toEqual({ tabs: [], shortcuts: [] });
  answers.get_material = ok({ nonsense: true });
  expect(await loadMeetingContents(id)).toEqual({ tabs: [], shortcuts: [] });
});

it("material with content gives the tab and the shortcut", async () => {
  as([[MEDIA, "multimedia"]]);
  answers.get_material = ok(fullMaterial);
  expect(await loadMeetingContents(id)).toEqual({
    tabs: ["material"],
    shortcuts: ["material"],
  });
});

it("a meeting that only has slides gives the Material shortcut; a failed slides read drops only them", async () => {
  as([[MEDIA, "multimedia"]]);
  answers.get_material = ok(emptyMaterial);
  answers.get_message_slides = ok([
    {
      blockKey: "99999999-9999-4999-8999-999999999999",
      name: "Prédica",
      position: 2,
      url: "https://www.canva.com/design/AAA/view",
    },
  ]);
  expect(await loadMeetingContents(id)).toEqual({
    tabs: ["material"],
    shortcuts: ["material"],
  });
  answers.get_message_slides = fail;
  expect(await loadMeetingContents(id)).toEqual({
    tabs: ["material"],
    shortcuts: [],
  });
  answers.get_material = ok(fullMaterial);
  expect((await loadMeetingContents(id)).shortcuts).toEqual(["material"]);
});

it("Sonido sees nothing new, and reads neither songs nor material", async () => {
  as([[SOUND, "sound"]]);
  answers.repertoire_song_counts = ok([{ meeting_id: id, songs: 0 }]);
  answers.get_material = ok(emptyMaterial);
  expect(await loadMeetingContents(id)).toEqual({ tabs: [], shortcuts: [] });
  expect(
    m.rpc.mock.calls.filter(([n]) =>
      ["repertoire_song_counts", "get_material"].includes(n),
    ),
  ).toEqual([]);
});

it("Programa/Admin keep opening Material to load it", async () => {
  as([]);
  answers.lyrics_review_status = ok([]);
  expect(await loadMeetingContents(id)).toEqual({
    tabs: ["material"],
    shortcuts: ["material"],
  });
});

it("Música + Multimedia, both empty: both tabs, no shortcuts", async () => {
  as([
    [MUSIC, "music"],
    [MEDIA, "multimedia"],
  ]);
  answers.repertoire_song_counts = ok([{ meeting_id: id, songs: 0 }]);
  answers.get_material = ok(emptyMaterial);
  expect(await loadMeetingContents(id)).toEqual({
    tabs: ["musica", "material"],
    shortcuts: [],
  });
});
