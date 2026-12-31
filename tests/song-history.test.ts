import { expect, it } from "vitest";
import {
  HISTORY_LIMIT,
  loadSongHistory,
  songHistory,
} from "../src/components/songs/song-history";

// 7.3 «Ficha de canción, tramo 1»: el historial sale del repertorio, que en la
// base son las canciones de los bloques de la revisión publicada. Se prueba la
// forma de las filas que devuelve la consulta anidada, no la base.

const uuid = (prefix: number, n: number) =>
  `${prefix}0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const S1 = uuid(1, 1);
const S2 = uuid(1, 2);
const S3 = uuid(1, 3);

const revision = (
  meetingId: string,
  localDate: string | null,
  title: string,
  published = true,
) => ({
  meeting_id: meetingId,
  local_date: localDate,
  published_at: published ? "2026-11-01T10:00:00Z" : null,
  meetings: { title, date: localDate },
});
const row = (songId: string, rev: ReturnType<typeof revision> | null) => ({
  song_id: songId,
  meeting_blocks: { revision_id: uuid(2, 9), meeting_revisions: rev },
});

it("arma el historial por canción con la reunión, su título y la fecha", () => {
  const m1 = uuid(3, 1);
  const map = songHistory([
    row(S1, revision(m1, "2026-10-04", "Culto del domingo")),
    row(S2, revision(m1, "2026-10-04", "Culto del domingo")),
  ]);
  expect(map.get(S1)).toEqual([
    { meetingId: m1, title: "Culto del domingo", date: "2026-10-04" },
  ]);
  expect(map.get(S2)).toHaveLength(1);
});

it("ordena de la más nueva a la más vieja y no repite la misma reunión", () => {
  const m1 = uuid(3, 1);
  const m2 = uuid(3, 2);
  const m3 = uuid(3, 3);
  const map = songHistory([
    row(S1, revision(m1, "2026-09-06", "Septiembre")),
    row(S1, revision(m2, "2026-11-22", "Noviembre")),
    row(S1, revision(m2, "2026-11-22", "Noviembre")),
    row(S1, revision(m3, "2026-10-04", "Octubre")),
  ]);
  expect(map.get(S1)?.map((e) => e.date)).toEqual([
    "2026-11-22",
    "2026-10-04",
    "2026-09-06",
  ]);
  expect(map.get(S1)?.map((e) => e.meetingId)).toEqual([m2, m3, m1]);
});

it("solo cuenta reuniones publicadas: un borrador no es historial", () => {
  const map = songHistory([
    row(S1, revision(uuid(3, 1), "2026-10-04", "Culto", false)),
    row(S2, null),
    { song_id: S3, meeting_blocks: null },
  ]);
  expect(map.size).toBe(0);
});

it(`se queda con las últimas ${HISTORY_LIMIT} reuniones de cada canción`, () => {
  const rows = Array.from({ length: HISTORY_LIMIT + 3 }, (_, i) =>
    row(S1, revision(uuid(3, i + 1), `2026-09-${String(i + 10)}`, `R${i}`)),
  );
  expect(songHistory(rows).get(S1)).toHaveLength(HISTORY_LIMIT);
});

it("una fila rota no rompe el historial de las demás", () => {
  const map = songHistory([
    { song_id: 7 },
    { song_id: S1, meeting_blocks: { meeting_revisions: { meeting_id: 3 } } },
    row(S2, revision(uuid(3, 1), "2026-10-04", "Culto")),
  ]);
  expect(map.get(S2)).toHaveLength(1);
  expect(map.get(S1)).toBeUndefined();
  expect(songHistory(null).size).toBe(0);
});

it("suma las reuniones donde está solo en el Setlist, sin repetir ni contar borradores", () => {
  const inBoth = uuid(3, 1);
  const only = uuid(3, 2);
  const setlist = (meeting_id: string, published = true) => ({
    meeting_id,
    title: "Domingo",
    meeting_date: "2026-11-08",
    published,
    song_id: S1,
  });
  const map = songHistory(
    [row(S1, revision(inBoth, "2026-10-04", "Domingo"))],
    HISTORY_LIMIT,
    [setlist(inBoth), setlist(only), setlist(uuid(3, 3), false)],
  );
  expect(map.get(S1)?.map((use) => use.meetingId)).toEqual([only, inBoth]);
});

it("no cuenta una canción que se quitó del Setlist ya definido", () => {
  const settled = uuid(3, 1);
  const legacy = uuid(3, 2);
  const map = songHistory(
    [
      row(S1, revision(settled, "2026-10-04", "Domingo")),
      row(S1, revision(legacy, "2026-09-06", "Domingo")),
      row(S2, revision(settled, "2026-10-04", "Domingo")),
    ],
    HISTORY_LIMIT,
    [
      {
        meeting_id: settled,
        title: "Domingo",
        meeting_date: "2026-10-04",
        published: true,
        song_id: S2,
      },
    ],
    new Set([settled]),
  );
  expect(map.get(S1)?.map((use) => use.meetingId)).toEqual([legacy]);
  expect(map.get(S2)?.map((use) => use.meetingId)).toEqual([settled]);
});

it("si no se pudo leer el Setlist, no borra lo del programa", async () => {
  const meeting = uuid(3, 1);
  const rows = [row(S1, revision(meeting, "2026-10-04", "Domingo"))];
  const page = { data: rows, error: null };
  const query: Record<string, unknown> = {
    then: (done: (value: unknown) => unknown) => Promise.resolve(done(page)),
  };
  for (const step of ["select", "eq", "in", "order", "range", "limit"])
    query[step] = () => query;
  const client = (setlist: unknown) => ({
    from: () => query,
    rpc: async (name: string) =>
      name === "settled_setlists"
        ? { data: [meeting], error: null }
        : { data: setlist, error: setlist ? null : { message: "x" } },
  });
  const failed = await loadSongHistory(client(null) as never, "org", [S1]);
  expect(failed.get(S1)).toHaveLength(1);
  const read = await loadSongHistory(client([]) as never, "org", [S1]);
  expect(read.get(S1)).toBeUndefined();
});
