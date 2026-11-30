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
