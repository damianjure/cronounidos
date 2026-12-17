import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  RedirectType: { replace: "replace" },
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));
import { undoSongLyrics } from "@/app/(interno)/canciones/actions";
import { undoSongChords } from "@/app/(interno)/recursos/canciones-actions";
import { undoRepertoire } from "@/app/(interno)/repertorio/[id]/actions";

const SONG = "40000000-0000-4000-8000-000000000001";
const ENTRY = "30000000-0000-4000-8000-000000000001";
const MEETING = "50000000-0000-4000-8000-000000000001";
const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};
beforeEach(() => {
  vi.clearAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockResolvedValue({ error: null });
});

describe("undoSongLyrics", () => {
  it("undoes through undo_song_lyrics and comes back to the ficha", async () => {
    await expect(
      undoSongLyrics(form({ songId: SONG, entryId: ENTRY })),
    ).rejects.toThrow(
      `redirect:/recursos?tab=canciones&song=${SONG}&ficha=letra&ok=letra-deshecha`,
    );
    expect(m.rpc).toHaveBeenCalledWith("undo_song_lyrics", {
      p_org: "org",
      p_entry: ENTRY,
    });
  });

  it("brings the search and page back, dropping unknown keys", async () => {
    await expect(
      undoSongLyrics(
        form({
          songId: SONG,
          entryId: ENTRY,
          keep_q: "Camino",
          keep_page: "2",
          keep_evil: "x",
        }),
      ),
    ).rejects.toThrow(
      `redirect:/recursos?tab=canciones&q=Camino&page=2&song=${SONG}&ficha=letra&ok=letra-deshecha`,
    );
  });

  it("rejects bad ids without calling the database", async () => {
    await expect(
      undoSongLyrics(form({ songId: "x", entryId: ENTRY })),
    ).rejects.toThrow("redirect:/canciones?error=datos");
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it("explains that someone else changed it since (40001)", async () => {
    m.rpc.mockResolvedValue({
      error: { code: "CU405", message: "Lyrics changed since" },
    });
    await expect(
      undoSongLyrics(form({ songId: SONG, entryId: ENTRY })),
    ).rejects.toThrow(
      `redirect:/recursos?tab=canciones&song=${SONG}&ficha=letra&error=cambio-posterior`,
    );
  });

  it("maps a refusal to «permiso»", async () => {
    m.rpc.mockResolvedValue({ error: { code: "42501", message: "Forbidden" } });
    await expect(
      undoSongLyrics(form({ songId: SONG, entryId: ENTRY })),
    ).rejects.toThrow("error=permiso");
  });
});

describe("undoSongChords", () => {
  it("undoes through undo_song_chords and comes back to Acordes", async () => {
    await expect(
      undoSongChords(form({ songId: SONG, entryId: ENTRY })),
    ).rejects.toThrow(
      `redirect:/recursos?tab=canciones&song=${SONG}&ok=cifrado-deshecho&ficha=acordes`,
    );
    expect(m.rpc).toHaveBeenCalledWith("undo_song_chords", {
      p_org: "org",
      p_entry: ENTRY,
    });
  });

  it("explains that someone else changed it since", async () => {
    m.rpc.mockResolvedValue({
      error: { code: "CU404", message: "Chords changed since" },
    });
    await expect(
      undoSongChords(form({ songId: SONG, entryId: ENTRY })),
    ).rejects.toThrow("error=cambio-posterior");
  });
});

describe("undoRepertoire", () => {
  it("undoes through undo_repertoire and comes back to the setlist", async () => {
    await expect(
      undoRepertoire(form({ meetingId: MEETING, entryId: ENTRY })),
    ).rejects.toThrow(`redirect:/repertorio/${MEETING}?ok=deshecho`);
    expect(m.rpc).toHaveBeenCalledWith("undo_repertoire", {
      p_meeting: MEETING,
      p_entry: ENTRY,
    });
  });

  it("says why it is blocked once the live has started", async () => {
    m.rpc.mockResolvedValue({
      error: { code: "CU407", message: "Live started" },
    });
    await expect(
      undoRepertoire(form({ meetingId: MEETING, entryId: ENTRY })),
    ).rejects.toThrow(`redirect:/repertorio/${MEETING}?error=vivo`);
  });

  it("explains that someone else changed it since", async () => {
    m.rpc.mockResolvedValue({
      error: { code: "CU403", message: "Repertoire changed since" },
    });
    await expect(
      undoRepertoire(form({ meetingId: MEETING, entryId: ENTRY })),
    ).rejects.toThrow(`?error=cambio-posterior`);
  });

  it("rejects a bad entry id without calling the database", async () => {
    await expect(
      undoRepertoire(form({ meetingId: MEETING, entryId: "no" })),
    ).rejects.toThrow(`redirect:/repertorio/${MEETING}?error=datos`);
    expect(m.rpc).not.toHaveBeenCalled();
  });
});
