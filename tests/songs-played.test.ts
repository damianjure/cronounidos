import { beforeEach, expect, it, vi } from "vitest";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  wide: true,
  read: null as unknown,
  asked: [] as (string | null)[],
}));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
vi.mock("@/components/meeting/meeting-desk", () => ({ useWide: () => m.wide }));
vi.mock("@/components/use-desk-read", () => ({
  useDeskRead: (path: string | null) => {
    m.asked.push(path);
    return path ? m.read : null;
  },
}));
import { SongPlayed, SongsPlayed } from "@/components/songs/songs-played";
import { GET } from "@/app/api/canciones/usadas/route";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const list = () =>
  renderToStaticMarkup(
    createElement(
      SongsPlayed,
      { ids: [A, B] } as ComponentProps<typeof SongsPlayed>,
      createElement(SongPlayed, { id: A }),
      createElement(SongPlayed, { id: B }),
    ),
  );
const get = (ids: string) =>
  GET(new Request(`http://x/api/canciones/usadas?ids=${ids}`));

beforeEach(() => {
  vi.clearAllMocks();
  m.wide = true;
  m.asked = [];
  m.read = { [A]: "2026-10-18" };
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
});

it("the list says when each song was used, only on a computer", () => {
  expect(list()).toContain("usada 18 oct");
  // One of the two was never used: the row does not repeat it.
  expect(list().match(/usada/g)).toHaveLength(1);
  m.wide = false;
  m.asked = [];
  expect(list()).toBe("");
  expect(m.asked).toEqual([null]);
});

it("a failed or pending read says nothing", () => {
  for (const read of ["failed", null]) {
    m.read = read;
    expect(list()).toBe("");
  }
});

it("answers only approved people, for the ids they ask", async () => {
  m.rpc.mockResolvedValue({
    data: [{ song_id: A, last_played: "2026-10-18" }],
    error: null,
  });
  const ok = await get(`${A},${B}`);
  expect(await ok.json()).toEqual({ [A]: "2026-10-18" });
  expect(ok.headers.get("Cache-Control")).toBe("no-store");
  expect(m.rpc).toHaveBeenCalledWith("song_last_played", {
    p_org: "org",
    p_ids: [A, B],
  });
  expect((await get("nope")).status).toBe(400);
  m.rpc.mockResolvedValue({ data: null, error: { message: "x" } });
  expect((await get(A)).status).toBe(503);
  m.access.mockResolvedValue({ state: "pending" });
  expect((await get(A)).status).toBe(401);
});
