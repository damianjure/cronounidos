import { expect, it, vi } from "vitest";
import { findNextMusicMeeting } from "@/lib/music/next-meeting";

const S1 = "11111111-1111-4111-8111-111111111111";
const B1 = "22222222-2222-4222-8222-222222222222";
const view = (over: Record<string, unknown> = {}) => ({
  scope: "music",
  version: 3,
  locked: false,
  canWrite: true,
  canShare: false,
  blocks: [{ blockKey: B1, name: "Alabanza" }],
  items: [],
  ...over,
});
const meeting = (n: number) => ({
  id: `a000000${n}-0000-4000-8000-000000000000`,
  title: `Reunión ${n}`,
  date: `2026-12-0${n}`,
});
const client = (rows: unknown[], views: Record<string, unknown>) => {
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "is", "gte", "in", "order"])
    chain[m] = vi.fn(() => chain);
  chain.limit = vi.fn(async () => ({ data: rows, error: null }));
  return {
    from: vi.fn(() => chain),
    rpc: vi.fn(async (_n: string, a: { p_meeting: string }) => ({
      data: views[a.p_meeting] ?? null,
      error: views[a.p_meeting] ? null : { message: "Forbidden" },
    })),
  };
};

it("toma la primera reunión próxima cuya música se puede editar, con su primer bloque", async () => {
  const [m1, m2] = [meeting(1), meeting(2)];
  const c = client([m1, m2], {
    [m1.id]: view({ canWrite: false }),
    [m2.id]: view({
      items: [{ songId: S1, title: "Canción", blockKey: B1, position: 0 }],
    }),
  });
  const next = await findNextMusicMeeting(c as never, "2026-12-01");
  expect(next).toMatchObject({
    id: m2.id,
    title: "Reunión 2",
    version: 3,
    blockKey: B1,
  });
  expect(next?.songIds.has(S1)).toBe(true);
});

it("salta la reunión bloqueada o sin bloques, y devuelve null si ninguna sirve", async () => {
  const [m1, m2] = [meeting(1), meeting(2)];
  const c = client([m1, m2], {
    [m1.id]: view({ locked: true }),
    [m2.id]: view({ blocks: [] }),
  });
  expect(await findNextMusicMeeting(c as never, "2026-12-01")).toBeNull();
});

it("un fallo de lectura no inventa una reunión", async () => {
  const c = client([], {});
  expect(await findNextMusicMeeting(c as never, "2026-12-01")).toBeNull();
});

// 14/12/2026 · La primera casi siempre sirve y se pregunta sola; si no, las
// demás se piden juntas y gana la primera en fecha.
it("con la primera editable no pregunta por las demás", async () => {
  const rows = [meeting(1), meeting(2), meeting(3)];
  const c = client(rows, Object.fromEntries(rows.map((m) => [m.id, view()])));
  const next = await findNextMusicMeeting(c as never, "2026-12-01");
  expect(next?.id).toBe(rows[0].id);
  expect(c.rpc).toHaveBeenCalledTimes(1);
});

it("si la primera no sirve, pide el resto junto y elige la primera en fecha", async () => {
  const [m1, m2, m3] = [meeting(1), meeting(2), meeting(3)];
  const c = client([m1, m2, m3], { [m2.id]: view(), [m3.id]: view() });
  const next = await findNextMusicMeeting(c as never, "2026-12-01");
  expect(next?.id).toBe(m2.id);
  expect(c.rpc).toHaveBeenCalledTimes(3);
});

// 31/12/2026 · Recursos on a computer shows the Setlist beside the library.
it("trae el Setlist en su orden, sin pedir nada más", async () => {
  const m1 = meeting(1);
  const item = (
    songId: string,
    title: string,
    position: number,
    key?: string,
  ) => ({ songId, title, blockKey: B1, position, key });
  const c = client([m1], {
    [m1.id]: view({
      items: [item(B1, "Segunda", 1), item(S1, "Primera", 0, "G")],
    }),
  });
  const next = await findNextMusicMeeting(c as never, "2026-12-01");
  expect(next?.songs).toEqual([
    { id: S1, title: "Primera", key: "G" },
    { id: B1, title: "Segunda", key: null },
  ]);
  expect(c.rpc).toHaveBeenCalledTimes(1);
});
