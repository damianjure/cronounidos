import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

// One Inicio render asks each read once, even though Inicio and the Bandeja
// both need it (same name, same arguments).
const m = vi.hoisted(() => ({
  early: vi.fn(),
  access: vi.fn(),
  rpc: vi.fn(),
  roles: vi.fn(),
  invitations: vi.fn(),
  asks: vi.fn(),
  tables: [] as string[],
}));
vi.mock("server-only", () => ({}));
// A failed read offers «Reintentar», which refreshes through the router.
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/lib/early-session", () => ({ earlySession: m.early }));
vi.mock("@/lib/auth-pages", () => ({ resumeMemberLink: vi.fn() }));
vi.mock("@/lib/nav-context", () => ({ loadNavContext: m.roles }));
vi.mock("@/lib/my-invitations", () => ({ loadInvitations: m.invitations }));
vi.mock("@/lib/availability/asks", () => ({ loadMeetingAsks: m.asks }));
vi.mock("@/lib/respuestas", async (original) => ({
  ...(await original<typeof import("@/lib/respuestas")>()),
  loadConfirmar: async () => ({
    ownPersonId: null,
    meetings: [],
    proposals: [],
    failed: false,
    proposalsFailed: false,
  }),
}));
import Inicio from "../src/app/(interno)/inicio/page";

const id = (n: number) =>
  `62000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const meeting = {
  id: id(90),
  date: "2099-11-01",
  title: "Reunión dominical",
  status: "published",
};
const TEAM = id(70);

beforeEach(() => {
  vi.resetAllMocks();
  m.tables = [];
  m.roles.mockResolvedValue({
    admin: false,
    special: null,
    programLevel: null,
    areas: [{ teamId: TEAM, name: "Sonido", level: "responsible" }],
  });
  m.invitations.mockResolvedValue({
    proposals: [],
    offers: [],
    rehearsals: [],
    accepted: 0,
    count: 0,
    failed: false,
  });
  m.asks.mockResolvedValue([]);
  m.rpc.mockImplementation(async (name: string) => {
    if (name === "coverage_matrix")
      return {
        data: [
          {
            meetingId: meeting.id,
            teamId: TEAM,
            teamName: "Sonido",
            roleId: id(80),
            roleName: "FOH",
            priority: "required",
            status: "unavailable",
          },
        ],
        error: null,
      };
    if (name === "team_stepped_down") return { data: [], error: null };
    return {
      data: ["list_requests", "list_my_availability_requests"].includes(name)
        ? []
        : null,
      error: null,
    };
  });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "user" },
    client: {
      // Like the real client: nothing is asked until it is awaited, and every
      // await asks again.
      rpc: (name: string, args?: unknown) => ({
        then: (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) =>
          m.rpc(name, args).then(ok, ko),
      }),
      from(table: string) {
        m.tables.push(table);
        const result = {
          data:
            table === "meeting_list" || table === "meetings" ? [meeting] : [],
          count: 0,
          error: null,
        };
        const query = {
          select: () => query,
          eq: () => query,
          gte: () => query,
          in: () => query,
          not: () => query,
          is: () => query,
          order: () => query,
          limit: () => query,
          then: (resolve: (value: typeof result) => unknown) =>
            Promise.resolve(result).then(resolve),
          maybeSingle: async () => ({ data: null, error: null }),
        };
        return query;
      },
    },
  });
});

it("each read of the page happens once per render, with the same arguments", async () => {
  renderToStaticMarkup(await Inicio({}));
  const seen = new Map<string, number>();
  for (const [name, args] of m.rpc.mock.calls) {
    const key = `${name}:${JSON.stringify(args ?? null)}`;
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  const names = m.rpc.mock.calls.map((c) => c[0]);
  // The reads both sides need were really made (the test would pass vacuously otherwise).
  for (const name of [
    "list_my_availability_requests",
    "list_requests",
    "coverage_matrix",
    "team_stepped_down",
    "can_edit_meetings",
  ])
    expect(names, name).toContain(name);
  expect([...seen].filter(([, n]) => n > 1)).toEqual([]);
  expect(m.roles).toHaveBeenCalledTimes(1);
  expect(m.invitations).toHaveBeenCalledTimes(1);
  expect(m.asks).toHaveBeenCalledTimes(1);
});

it("what was started before the access check is used, not asked again", async () => {
  const { client } = await m.access();
  m.early.mockResolvedValue({ client, token: "t", userId: "user" });
  renderToStaticMarkup(await Inicio({}));
  expect(m.invitations).toHaveBeenCalledExactlyOnceWith(client, "user");
  expect(m.asks).toHaveBeenCalledTimes(1);
  const names = m.rpc.mock.calls.map((c) => c[0]);
  expect(names.filter((name) => name === "my_welcome")).toHaveLength(1);
});

it("what was read for another account never reaches the screen", async () => {
  const { client } = await m.access();
  m.early.mockResolvedValue({ client, token: "t", userId: "somebody-else" });
  renderToStaticMarkup(await Inicio({}));
  expect(m.invitations.mock.calls.map((call) => call[1])).toEqual([
    "somebody-else",
    "user",
  ]);
});

it("nobody sees Inicio when the access check sends them away", async () => {
  const { client } = await m.access();
  m.early.mockResolvedValue({ client, token: "t", userId: "user" });
  m.access.mockRejectedValue(new Error("redirect:/ingresar"));
  await expect(Inicio({})).rejects.toThrow("redirect:/ingresar");
  expect(m.roles).not.toHaveBeenCalled();
});
