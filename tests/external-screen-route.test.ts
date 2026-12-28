import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ admin: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ adminClient: m.admin }));
import * as route from "@/app/api/pantalla/reunion/route";

const key = "a1".repeat(32);
const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const call = (authorization?: string, url = "") =>
  route.GET(
    new Request(`https://crono.example.invalid/api/pantalla/reunion${url}`, {
      headers: authorization ? { authorization } : {},
    }),
  );
const secret = "NO-DEBE-SALIR";
const data = {
  found: true,
  serverTime: "2026-12-28T13:05:00.123456+00:00",
  org: secret,
  meeting: {
    id: id(1),
    title: "Domingo ficticio",
    startsAt: "2026-12-28T10:00:00-03:00",
    timezone: "America/Argentina/Buenos_Aires",
    notes: secret,
    blocks: [
      {
        id: id(2),
        name: "Alabanza",
        startsAt: "2026-12-28T13:00:00+00:00",
        durationSeconds: 1200,
        liveNote: secret,
        people: [secret],
        songs: [{ title: "Canción ficticia", artist: null, lyrics: secret }],
      },
    ],
  },
  live: {
    status: "running",
    activeBlockId: id(2),
    blockStartedAt: "2026-12-28T13:02:00.9+00:00",
    startedAt: "2026-12-28T13:00:10+00:00",
    controller: secret,
  },
};
beforeEach(() => {
  vi.resetAllMocks();
  m.admin.mockReturnValue({ rpc: m.rpc });
  m.rpc.mockResolvedValue({ data, error: null });
});

it("answers the contract with ProDeck and drops every other field", async () => {
  const response = await call(`Bearer ${key}`);
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(m.rpc.mock.calls).toEqual([["external_screen", { p_token: key }]]);
  expect(await response.json()).toEqual({
    version: 1,
    serverTime: "2026-12-28T13:05:00Z",
    meeting: {
      id: id(1),
      title: "Domingo ficticio",
      startsAt: "2026-12-28T13:00:00Z",
      timezone: "America/Argentina/Buenos_Aires",
      blocks: [
        {
          id: id(2),
          name: "Alabanza",
          startsAt: "2026-12-28T13:00:00Z",
          durationSeconds: 1200,
          songs: [{ title: "Canción ficticia", artist: null }],
        },
      ],
    },
    live: {
      status: "running",
      activeBlockId: id(2),
      blockStartedAt: "2026-12-28T13:02:00Z",
      startedAt: "2026-12-28T13:00:10Z",
    },
  });
});

it("without a meeting it is a 200 with nulls, not an error", async () => {
  m.rpc.mockResolvedValue({
    data: { ...data, meeting: null, live: null },
    error: null,
  });
  const response = await call(`bearer ${key}`);
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ meeting: null, live: null });
});

it("missing, malformed and revoked keys get the very same 401", async () => {
  m.rpc.mockResolvedValue({ data: { found: false }, error: null });
  const answers = await Promise.all(
    [undefined, "Bearer corta", `Basic ${key}`, key, `Bearer ${key}`].map(
      async (header) => {
        const r = await call(header);
        return [r.status, [...r.headers], await r.text()];
      },
    ),
  );
  for (const answer of answers) expect(answer).toEqual(answers[0]);
  expect(answers[0][0]).toBe(401);
  expect(JSON.stringify(answers)).not.toContain(key);
  // Only the well-formed one reached the database.
  expect(m.rpc).toHaveBeenCalledTimes(1);
});

it("a key in the address is ignored", async () => {
  expect((await call(undefined, `?clave=${key}&token=${key}`)).status).toBe(
    401,
  );
  expect(m.rpc).not.toHaveBeenCalled();
});

it("a failure is generic, and nothing is logged", async () => {
  const logs = (["log", "warn", "error", "info"] as const).map((name) =>
    vi.spyOn(console, name).mockImplementation(() => undefined),
  );
  m.rpc.mockResolvedValue({ data: null, error: { message: secret } });
  const broken = await call(`Bearer ${key}`);
  expect(broken.status).toBe(500);
  expect(await broken.text()).not.toContain(secret);
  m.admin.mockImplementation(() => {
    throw new Error(secret);
  });
  const unset = await call(`Bearer ${key}`);
  expect(unset.status).toBe(503);
  expect(await unset.text()).not.toContain(secret);
  for (const log of logs) expect(log).not.toHaveBeenCalled();
});

it("only GET exists", () => {
  for (const method of ["POST", "PUT", "PATCH", "DELETE"])
    expect(route).not.toHaveProperty(method);
});
