import { beforeEach, expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  nav: vi.fn(),
  team: vi.fn(),
  proposals: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/lib/nav-context", () => ({ loadNavContext: m.nav }));
vi.mock("@/lib/team-request-inbox", () => ({
  loadTeamRequestInbox: async () => ({}),
}));
vi.mock("@/components/team-request-inbox", () => ({
  TeamRequestInbox: () => null,
}));
vi.mock("@/components/cross-team-request", () => ({
  CrossTeamRequest: () => null,
}));
vi.mock("@/components/team-invitations", () => ({
  TeamInvitations: () => null,
}));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
import AreaTeam from "../src/app/(interno)/mi-area/equipo/page";

const uid = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const teamId = uid(1);
const chain = (rows: unknown[]) => {
  const c: Record<string, unknown> = {};
  for (const k of ["select", "eq", "order"]) c[k] = () => c;
  c.then = (ok: (v: unknown) => unknown) =>
    Promise.resolve({ data: rows, error: null }).then(ok);
  return c;
};
const teamData = (over: Record<string, unknown> = {}) => ({
  members: [
    {
      userId: uid(10),
      name: "Ana Ficticia",
      level: "collaborator",
      faculties: ["assign", "confirm"],
    },
  ],
  candidates: [{ userId: uid(11), name: "Beto Ficticio" }],
  canManageMembers: true,
  canNameResponsible: true,
  isProgramTeam: false,
  ...over,
});
function mount(
  team: ReturnType<typeof teamData>,
  proposals: { id: string; user_id: string }[] = [],
  area = { name: "Media", areaKey: null as string | null },
) {
  m.nav.mockResolvedValue({ admin: true, areas: [] });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: {
      rpc: (name: string) =>
        Promise.resolve({
          error: null,
          data:
            name === "list_manageable_teams"
              ? [
                  {
                    teamId,
                    ...area,
                    programManaged: false,
                    hasResponsible: false,
                  },
                ]
              : name === "list_area_team"
                ? team
                : [],
        }),
      from: (table: string) =>
        chain(table === "team_responsible_proposals" ? proposals : []),
    },
  });
}
const render = async (params: Record<string, string> = {}) => {
  const { prelude } = await prerender(
    await AreaTeam({ searchParams: Promise.resolve(params) }),
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
beforeEach(() => vi.resetAllMocks());

it("R-11: names the pending proposal and offers to withdraw it", async () => {
  mount(teamData(), [{ id: uid(50), user_id: uid(11) }]);
  const html = await render();
  expect(html).toContain("Propuesta pendiente");
  expect(html).toContain("Beto Ficticio");
  expect(html).toContain("Retirar la propuesta");
  expect(html).toContain('name="retire"');
});

it("R-11: without a pending proposal nothing is announced", async () => {
  mount(teamData());
  const html = await render();
  expect(html).not.toContain("Propuesta pendiente");
  expect(html).toContain("Nombrar Responsable");
});

it("R-13: «Quitar del equipo» asks first and says what changes", async () => {
  mount(teamData());
  const html = await render();
  expect(html).toContain("Ana Ficticia");
  expect(html).toContain("Quitar del equipo");
  expect(html).toContain("Quitar a Ana</");
  expect(html).toContain("Deja de ver el equipo. Su historial se conserva.");
});

// Approved 03/12/2026: one row per person, one open at a time, short texts.
it("shows each Integrante as a closed row that says what they can do", async () => {
  mount(teamData());
  const html = await render();
  expect(html).toMatch(/<details class="member-fold" name="team-member">/);
  expect(html).toContain("Asignar puestos · Confirmar por otros");
  expect(html).toContain("Cómo funciona");
  expect(html).not.toContain("Permite asignar personas");
  expect(html).not.toContain('type="search"');
});

it("says «Solo participa» and offers a search past twelve people", async () => {
  const one = teamData().members[0];
  mount(
    teamData({
      members: Array.from({ length: 13 }, (_, i) => ({
        ...one,
        userId: uid(20 + i),
        faculties: [],
      })),
    }),
  );
  const html = await render();
  expect(html).toContain("Solo participa");
  expect(html).toContain('type="search"');
});

it("R-14: speaks of Admin and says when the area has nobody", async () => {
  mount(teamData({ members: [], canNameResponsible: false }));
  const html = await render();
  expect(html).toContain("eso lo hace Admin");
  expect(html).toContain("Todavía no hay personas en el equipo.");
});

it("labels the program area and its roles without changing the form values", async () => {
  const team = teamData();
  mount(
    teamData({
      isProgramTeam: true,
      members: [
        ...team.members,
        { ...team.members[0], userId: uid(12), level: "responsible" },
      ],
    }),
    [],
    { name: "Programa", areaKey: "program" },
  );
  const html = await render();
  expect(html).toContain("<h1>Equipo · Coordinación</h1>");
  expect(html).toContain("Controlar el vivo");
  expect(html).toContain('class="pill">Coordinador de reunión</span>');
  expect(html).toContain(`name="team" value="${teamId}"`);
  expect(html).toContain('name="program" value="1"');
});

it("keeps the existing sections for an area with people", async () => {
  mount(teamData());
  const html = await render();
  expect(html).toContain("Equipo · Media");
  for (const h of [
    "Personas del equipo",
    "Historial de facultades",
    "Sumar a alguien con cuenta",
  ])
    expect(html).toContain(h);
  expect(html).toContain(">Guardar</");
});
