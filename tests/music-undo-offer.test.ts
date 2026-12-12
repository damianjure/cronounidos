import { describe, expect, it, vi } from "vitest";
import {
  agoText,
  chordsUndoOffer,
  lyricsUndoOffer,
  repertoireUndoOffer,
  undoOffer,
} from "@/lib/music/undo";

const ENTRY = "30000000-0000-4000-8000-000000000001";
const SONG = "40000000-0000-4000-8000-000000000001";
const MEETING = "50000000-0000-4000-8000-000000000001";
const row = (over: Record<string, unknown> = {}) => ({
  id: ENTRY,
  at: "2026-12-12T12:00:00Z",
  actorName: "Ana R.",
  isUndo: false,
  canUndo: true,
  ...over,
});

describe("undoOffer", () => {
  it("offers the newest entry when the database says it can be undone", () => {
    expect(undoOffer([row()])).toEqual({
      entryId: ENTRY,
      actorName: "Ana R.",
      at: "2026-12-12T12:00:00Z",
    });
  });

  it("keeps a missing author as null", () => {
    expect(undoOffer([row({ actorName: null })])?.actorName).toBeNull();
    expect(undoOffer([row({ actorName: undefined })])?.actorName).toBeNull();
  });

  it("offers nothing when the newest entry cannot be undone", () => {
    expect(undoOffer([row({ canUndo: false })])).toBeNull();
  });

  it("offers nothing when the newest entry is itself an undo", () => {
    expect(undoOffer([row({ isUndo: true })])).toBeNull();
  });

  it("only looks at the newest entry, never at an older one", () => {
    expect(
      undoOffer([
        row({ canUndo: false }),
        row({ id: "30000000-0000-4000-8000-000000000002" }),
      ]),
    ).toBeNull();
  });

  it.each([[null], [undefined], [[]], ["x"], [[{ id: "no-uuid" }]]])(
    "offers nothing for %j",
    (rows) => {
      expect(undoOffer(rows)).toBeNull();
    },
  );
});

describe("agoText", () => {
  const now = new Date("2026-12-12T12:00:00Z");
  it.each([
    ["2026-12-12T11:59:40Z", "hace un momento"],
    ["2026-12-12T11:55:00Z", "hace 5 min"],
    ["2026-12-12T09:00:00Z", "hace 3 h"],
    ["2026-12-11T10:00:00Z", "ayer"],
    ["2026-12-09T12:00:00Z", "hace 3 días"],
    ["no es una fecha", ""],
    ["2026-12-12T12:05:00Z", "hace un momento"],
  ])("%s → %s", (iso, text) => {
    expect(agoText(iso, now)).toBe(text);
  });
});

describe("loaders", () => {
  const client = (result: { data?: unknown; error?: unknown }) => {
    const rpc = vi
      .fn()
      .mockResolvedValue({ data: null, error: null, ...result });
    return { rpc, client: { rpc } as never };
  };

  it("asks for the newest lyrics entry only", async () => {
    const c = client({ data: [row()] });
    expect((await lyricsUndoOffer(c.client, "org", SONG))?.entryId).toBe(ENTRY);
    expect(c.rpc).toHaveBeenCalledWith("list_song_lyrics_history", {
      p_org: "org",
      p_song: SONG,
      p_limit: 1,
    });
  });

  it("asks for the newest chords entry only", async () => {
    const c = client({ data: [row()] });
    expect((await chordsUndoOffer(c.client, "org", SONG))?.entryId).toBe(ENTRY);
    expect(c.rpc).toHaveBeenCalledWith("list_song_chords_history", {
      p_org: "org",
      p_song: SONG,
      p_limit: 1,
    });
  });

  it("reads the repertoire history of the meeting", async () => {
    const c = client({ data: [row()] });
    expect((await repertoireUndoOffer(c.client, MEETING))?.entryId).toBe(ENTRY);
    expect(c.rpc).toHaveBeenCalledWith("list_repertoire_history", {
      p_meeting: MEETING,
    });
  });

  it("hides the button when the database refuses or throws", async () => {
    expect(
      await lyricsUndoOffer(
        client({ error: { message: "Forbidden" } }).client,
        "org",
        SONG,
      ),
    ).toBeNull();
    const boom = { rpc: vi.fn().mockRejectedValue(new Error("red")) } as never;
    expect(await repertoireUndoOffer(boom, MEETING)).toBeNull();
  });
});
