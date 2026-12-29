import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { loadNoteSheetData } from "@/components/notes/new-note-form";
import { reachLines, type NoteGap } from "@/lib/note-reach";
import { fakeClient, MEETING, ORG } from "./bandeja-leer-fake";

// Owner, 29/12/2026: before sending a note linked to a meeting, say which of the
// chosen teams nobody, or only its Responsable, is going to read it.
const SOUND = "20000000-0000-4000-8000-000000000901";
const MUSIC = "20000000-0000-4000-8000-000000000902";
const teams = [
  { id: MUSIC, name: "Música" },
  { id: SOUND, name: "Sonido" },
];
const gap = (over: Partial<NoteGap> = {}): NoteGap => ({
  meetingId: MEETING,
  teamId: SOUND,
  posts: false,
  lead: false,
  ...over,
});
const texts = (
  gaps: NoteGap[],
  over: Partial<Parameters<typeof reachLines>[2]> = {},
) =>
  reachLines(gaps, teams, {
    meetingId: MEETING,
    teams: [SOUND, MUSIC],
    mentions: 0,
    ...over,
  }).map((l) => l.text);

it("says that nobody will read it, or that only the Responsable will", () => {
  expect(texts([gap()])).toEqual([
    "Nadie de Sonido tiene puesto ese día y no hay Responsable con cuenta: no la va a leer nadie.",
  ]);
  expect(texts([gap({ lead: true })])).toEqual([
    "Nadie de Sonido tiene puesto ese día. La lee su Responsable.",
  ]);
});

it("does not say that nobody has a post when they do, without an account", () => {
  expect(texts([gap({ posts: true })])).toEqual([
    "En Sonido nadie con puesto ese día tiene cuenta y no hay Responsable con cuenta: no la va a leer nadie.",
  ]);
  expect(texts([gap({ posts: true, lead: true })])).toEqual([
    "En Sonido nadie con puesto ese día tiene cuenta. La lee su Responsable.",
  ]);
});

it("stays quiet without meeting, without that team, with mentions or with readers", () => {
  expect(texts([gap()], { meetingId: "" })).toEqual([]);
  expect(texts([gap()], { teams: [MUSIC] })).toEqual([]);
  expect(texts([gap()], { mentions: 1 })).toEqual([]);
  expect(texts([])).toEqual([]);
});

it("the form asks for it next to the candidates, and a failure is not «nobody»", async () => {
  const tables = {
    teams: { data: [{ id: SOUND, name: "Sonido", area_key: "sound" }] },
    meetings: { data: [{ id: MEETING, title: "Culto", date: "2099-01-04" }] },
  };
  const ok = fakeClient(tables, { team_note_reach: { data: [gap()] } });
  const sheet = await loadNoteSheetData(ok.client, ORG);
  expect(sheet.reach).toEqual([gap()]);
  expect(ok.calls).toContain("rpc:team_note_reach");
  const down = fakeClient(tables, {
    team_note_reach: { data: null, error: { message: "x" } },
  });
  const failed = await loadNoteSheetData(down.client, ORG);
  expect(failed.reach).toBeNull();
  expect(failed.canSend).toBe(true);
});
