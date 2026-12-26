import { beforeEach, describe, expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";

// The Colabora of Programa proposes tasks to the other teams (Slice 11, S7),
// and gets nothing else on them.
const m = vi.hoisted(() => ({
  access: vi.fn(),
  nav: vi.fn(),
  reads: [] as { table: string; filters: Record<string, unknown> }[],
  proposals: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/lib/nav-context", () => ({ loadNavContext: m.nav }));
vi.mock("@/lib/team-request-inbox", () => ({
  loadTeamRequestInbox: async () => ({ rows: [{}] }),
}));
vi.mock("@/lib/team-person-requests", () => ({
  loadTeamPersonRequests: async () => ({ rows: [] }),
}));
vi.mock("@/components/submit-button", async () => {
  const { createElement } = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      createElement("button", null, children),
  };
});
vi.mock("@/components/side-form", async () => {
  const { createElement } = await import("react");
  return {
    SideForm: ({ children }: { children: import("react").ReactNode }) =>
      createElement("form", null, children),
  };
});
vi.mock("@/app/(interno)/mi-area/actions", () => ({
  proposeAreaTask: vi.fn(),
  decideAreaProposal: vi.fn(),
}));
vi.mock("@/components/meeting/positions-missing", async () => {
  const { createElement } = await import("react");
  return {
    PositionsMissing: () => createElement("div", null, "POSITIONS"),
  };
});
vi.mock("@/components/area/preparation", async () => {
  const { createElement } = await import("react");
  return { Preparation: () => createElement("div", null, "PREPARATION") };
});
import MyArea from "../src/app/(interno)/mi-area/page";
import { loadAreaPage } from "@/lib/area-page-load";

const uid = (n: number) =>
  `30000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const program = uid(10);
const music = uid(11);
const sound = uid(12);
const meetingId = uid(1);
const teams = [
  { id: music, name: "Música", area_key: "music" },
  { id: program, name: "Programa", area_key: "program" },
  { id: sound, name: "Sonido", area_key: "sound" },
];

const chain = (table: string) => {
  const filters: Record<string, unknown> = {};
  m.reads.push({ table, filters });
  const result = () =>
    table === "teams"
      ? { data: teams, error: null }
      : table === "meeting_list"
        ? {
            data: [
              {
                id: meetingId,
                title: "Encuentro A",
                date: "2099-11-01",
                status: "published",
              },
            ],
            error: null,
          }
        : table === "area_tasks"
          ? m.proposals()
          : { data: [], error: null };
  const c: Record<string, unknown> = {};
  for (const k of ["select", "gte", "in", "order"]) c[k] = () => c;
  c.eq = (column: string, value: unknown) => {
    filters[column] = value;
    return c;
  };
  c.limit = () => Promise.resolve(result());
  c.maybeSingle = () =>
    Promise.resolve({ data: { area_key: "music" }, error: null });
  c.then = (ok: (v: unknown) => unknown) => Promise.resolve(result()).then(ok);
  return c;
};

type Level = "responsible" | "collaborator";
const sign = (
  own: [string, string, Level][],
  { admin = false }: { admin?: boolean } = {},
) => {
  m.nav.mockResolvedValue({
    admin,
    special: null,
    programLevel: own.find(([id]) => id === program)?.[2] ?? null,
    areas: own.map(([teamId, name, level]) => ({ teamId, name, level })),
  });
};
const access = () => ({
  state: "approved" as const,
  orgId: "org",
  user: { id: "me" },
  client: {
    rpc: async () => ({ data: [], error: null }),
    from: chain,
  },
});
const load = (params: Record<string, string> = {}) =>
  loadAreaPage(access() as never, params);
const render = async (params: Record<string, string> = {}) => {
  const { prelude } = await prerender(
    await MyArea({ searchParams: Promise.resolve(params) }),
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};

beforeEach(() => {
  vi.resetAllMocks();
  m.reads.length = 0;
  m.access.mockResolvedValue(access());
  m.proposals.mockReturnValue({ data: [], error: null });
});

describe("the Colabora of Programa", () => {
  beforeEach(() => sign([[program, "Programa", "collaborator"]]));

  it("chooses the other active teams, own team first", async () => {
    const page = await load();
    expect(page?.areas.map((x) => x.name)).toEqual([
      "Coordinación",
      "Música",
      "Sonido",
    ]);
    expect(page?.area.id).toBe(program);
    expect(page?.proposalOnly).toBe(false);
  });

  it("gets only the proposal on a team that is not theirs", async () => {
    const page = await load({ area: music });
    expect(page).toMatchObject({
      proposalOnly: true,
      canPropose: true,
      privileged: false,
      responsible: false,
      waitingRequests: 0,
      pendingReviews: [],
      inboxFailed: false,
      prepLink: null,
    });
  });

  it("reads only their own waiting proposals, with nothing to decide", async () => {
    m.proposals.mockReturnValue({
      data: [{ id: uid(50), title: "Ensayo", note: null, required: true }],
      error: null,
    });
    const page = await load({ area: music });
    expect(page?.ownProposals).toEqual([
      {
        id: uid(50),
        title: "Ensayo",
        note: null,
        required: true,
        mine: true,
        canDecide: false,
      },
    ]);
    expect(m.reads.find((r) => r.table === "area_tasks")?.filters).toEqual({
      org_id: "org",
      meeting_id: meetingId,
      team_id: music,
      status: "proposed",
      proposed_by: "me",
    });
  });

  it("sees the team select and the proposal form, and no other action", async () => {
    const html = await render({ area: music });
    expect(html).toContain("<h1>Música</h1>");
    expect(html).toMatch(/<select[^>]*name="area"/);
    expect(html).toContain("Proponer una tarea");
    expect(html).toContain(`name="team" value="${music}"`);
    for (const absent of [
      "POSITIONS",
      "PREPARATION",
      "El equipo",
      "/mi-area/equipo",
      "Aceptar",
      "Rechazar",
      "Ves todos los equipos",
    ])
      expect(html).not.toContain(absent);
  });

  it("is told when their proposals could not be read", async () => {
    m.proposals.mockReturnValue({ data: null, error: { message: "timeout" } });
    const html = await render({ area: music });
    expect(html).toContain("No se pudo cargar tu equipo. Reintentá.");
    expect(html).not.toContain("No hay propuestas en espera");
  });

  it("keeps their own team as it was", async () => {
    const html = await render();
    expect(html).toContain("POSITIONS");
    expect(html).toContain("PREPARATION");
  });
});

it("a team they also lead keeps everything", async () => {
  sign([
    [program, "Programa", "collaborator"],
    [music, "Música", "responsible"],
  ]);
  const page = await load({ area: music });
  expect(page).toMatchObject({
    proposalOnly: false,
    responsible: true,
    waitingRequests: 1,
  });
  expect(page?.prepLink).not.toBeNull();
  expect(page?.areas.map((x) => x.name)).toEqual([
    "Coordinación",
    "Música",
    "Sonido",
  ]);
});

it.each([
  ["Admin", [], { admin: true }, ["Coordinación", "Música", "Sonido"]],
  [
    "the Programa Responsable",
    [[program, "Programa", "responsible"]],
    {},
    ["Coordinación", "Música", "Sonido"],
  ],
  [
    "another team's Responsable",
    [[music, "Música", "responsible"]],
    {},
    ["Música"],
  ],
  ["an Integrante", [[sound, "Sonido", "collaborator"]], {}, ["Sonido"]],
] as const)("%s sees the teams of before", async (_, own, who, names) => {
  sign(own as unknown as [string, string, Level][], who);
  const page = await load();
  expect(page?.areas.map((x) => x.name)).toEqual(names);
  expect(page?.proposalOnly).toBe(false);
  expect(m.reads.some((r) => r.table === "area_tasks")).toBe(false);
});
