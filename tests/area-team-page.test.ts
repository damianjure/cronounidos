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
  InviteByEmail: ({
    roster,
    invitable,
  }: {
    roster: { name: string }[];
    invitable: { name: string }[];
  }) =>
    roster.length
      ? `FORM-CORREO ${invitable.map((p) => p.name).join(",")}|`
      : "FORM-CORREO",
  InviteLink: () => "FORM-ENLACE",
  InvitationList: () => null,
}));
// The sheets only draw their content once opened: draw it all to read it.
vi.mock("@/components/directory/person-sheet-rows", async () => {
  const React = await import("react");
  return {
    PersonSheetRows: ({
      rows,
    }: {
      rows: { id: string; label: string; content?: React.ReactNode }[];
    }) =>
      rows.map((r) =>
        React.createElement("div", { key: r.id }, `[${r.label}]`, r.content),
      ),
  };
});
vi.mock("@/components/ui/sheet-menu", async () => {
  const React = await import("react");
  return {
    SheetMenu: ({
      label,
      options,
    }: {
      label: string;
      options: { id: string; label: string; content: React.ReactNode }[];
    }) =>
      React.createElement(
        "div",
        null,
        `[${label}]`,
        ...options.map((o) =>
          React.createElement("div", { key: o.id }, `{${o.label}}`, o.content),
        ),
      ),
  };
});
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({
      children,
      name,
      value,
    }: {
      children: import("react").ReactNode;
      name?: string;
      value?: string;
    }) => React.createElement("button", { name, value }, children),
  };
});
vi.mock("@/components/team/team-availability", () => ({
  TeamAvailability: ({ teamId, titled }: Record<string, unknown>) =>
    `AVAIL ${teamId} titled=${Boolean(titled)}`,
}));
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
  for (const k of ["select", "eq", "in", "order"]) c[k] = () => c;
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
  more: { teamId: string; name: string }[] = [],
  tables: Record<string, unknown[]> = {},
  accountRows: unknown[] | null = [],
  editsMeetings = false,
  askable: { teamId: string; name: string }[] = [],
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
            name === "can_edit_meetings"
              ? editsMeetings
              : name === "team_invite_accounts"
                ? accountRows
                : name === "list_manageable_teams"
                  ? [
                      {
                        teamId,
                        ...area,
                        programManaged: false,
                        hasResponsible: false,
                      },
                      ...more.map((x) => ({
                        ...x,
                        areaKey: null,
                        programManaged: false,
                        hasResponsible: false,
                      })),
                    ]
                  : name === "list_area_team"
                    ? team
                    : name === "list_askable_teams"
                      ? askable
                      : [],
        }),
      from: (table: string) =>
        chain(
          table === "team_responsible_proposals"
            ? proposals
            : (tables[table] ?? []),
        ),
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
  expect(html).toMatch(/class="member-remove"/);
  expect(html).toContain('name="confirmed"');
  expect(html).toContain("Quitar del equipo");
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
    "[Agregar persona]",
    "Gestión del equipo",
  ])
    expect(html).toContain(h);
  expect(html).toContain(">Guardar</");
});

it("offers the three ways to add someone under «Agregar persona»", async () => {
  mount(teamData());
  const html = await render();
  expect(html).toContain("{Ya tiene cuenta}");
  expect(html).toContain("{Invitar por correo}FORM-CORREO");
  expect(html).toContain("{Enlace o QR}FORM-ENLACE");
});

it("drops «Ya tiene cuenta» when nobody is left to add", async () => {
  mount(teamData({ candidates: [] }));
  const html = await render();
  expect(html).not.toContain("{Ya tiene cuenta}");
  expect(html).toContain("{Invitar por correo}");
});

it("draws nothing for what is empty", async () => {
  mount(teamData());
  const html = await render();
  expect(html).not.toContain("Historial de facultades");
  expect(html).not.toContain("Todavía no se activó ninguna facultad.");
});

it("keeps «Gestión de Coordinación» only while there is no Responsable", async () => {
  mount(teamData());
  expect(await render()).toContain("[Gestión de Coordinación]");
  const one = teamData().members[0];
  mount(teamData({ members: [{ ...one, level: "responsible" }] }));
  expect(await render()).not.toContain("[Gestión de Coordinación]");
});

// After asking, the action comes back with only «equipo»: the title must follow.
it("titles Disponibilidad with the team being shown", async () => {
  mount(teamData(), [], undefined, [{ teamId: uid(2), name: "Sonido" }]);
  const html = await render({ tab: "disponibilidad", equipo: uid(2) });
  expect(html).toContain("<h1>Equipo · Sonido</h1>");
  expect(html).toContain(`AVAIL ${uid(2)} titled=true`);
});

it("names an unmanaged team being consulted and offers none of the other tabs", async () => {
  mount(teamData(), [], undefined, [], {}, [], false, [
    { teamId: uid(9), name: "Alabanza" },
  ]);
  const html = await render({ tab: "disponibilidad", equipo: uid(9) });
  expect(html).toContain("<h1>Equipo · Alabanza</h1>");
  expect(html).toContain(`AVAIL ${uid(9)} titled=true`);
  expect(html).not.toContain("Secciones del equipo");
});

it("shows one notice only for a refused availability request", async () => {
  mount(teamData());
  const html = await render({ tab: "disponibilidad", error: "fechas" });
  expect(html).not.toContain("No se pudo completar el cambio");
});

it("keeps tabs and a neutral title when the team cannot be named", async () => {
  mount(teamData());
  const html = await render({ tab: "disponibilidad", equipo: uid(9) });
  expect(html).toContain("<h1>Disponibilidad del equipo</h1>");
  expect(html).toContain(`AVAIL ${uid(9)} titled=false`);
  expect(html).toContain("Secciones del equipo");
});

const rosterPerson = (n: number, first_name: string) => ({
  person_id: uid(n),
  people: { first_name, last_name: "Ficticia" },
});
const roster = {
  team_memberships: [
    rosterPerson(30, "Ana"),
    rosterPerson(31, "Dora"),
    rosterPerson(32, "Eva"),
  ],
};
// Eva has an account but is not in this team.
const accounts = [
  { person_id: uid(30), is_member: true },
  { person_id: uid(32), is_member: false },
];

it("does not offer an email invitation to whoever already has an account", async () => {
  mount(teamData(), [], undefined, [], roster, accounts);
  expect(await render()).toContain("FORM-CORREO Dora Ficticia|");
});

// Whoever cannot add an account directly keeps it in the invitation list.
it("keeps an outside account listed for whoever cannot add it", async () => {
  const team = teamData({ canManageMembers: false });
  mount(team, [], undefined, [], roster, accounts);
  expect(await render()).toContain("FORM-CORREO Dora Ficticia,Eva Ficticia|");
});

it("lists everyone when the account read fails", async () => {
  mount(teamData(), [], undefined, [], roster, null);
  expect(await render()).toContain(
    "FORM-CORREO Ana Ficticia,Dora Ficticia,Eva Ficticia|",
  );
});

const withoutAccount = (html: string) =>
  [...html.matchAll(/<li data-name="([^"]*)"[^>]*data-account="no"/g)].map(
    (x) => x[1],
  );

const rowOf = (html: string, name: string) => {
  const row = html.slice(html.indexOf(`data-name="${name}"`));
  return row.slice(0, row.indexOf("</li>"));
};

it("lets whoever manages members take out someone without account", async () => {
  mount(teamData(), [], undefined, [], roster, accounts);
  const html = await render();
  // Ana is a member with an account; Eva has an account outside the team.
  expect(withoutAccount(html)).toEqual(["Dora Ficticia"]);
  const only = rowOf(html, "Dora Ficticia");
  expect(only).toContain("Sin cuenta");
  expect(only).toContain("Quitar del equipo");
  expect(only).toContain(`name="person" value="${uid(31)}"`);
  expect(only).toContain('name="confirmed"');
});

it("lists people without account with no actions for whoever cannot manage members", async () => {
  mount(
    teamData({ canManageMembers: false }),
    [],
    undefined,
    [],
    roster,
    accounts,
  );
  const only = rowOf(await render(), "Dora Ficticia");
  expect(only).toContain("Sin cuenta");
  expect(only).not.toContain("<form");
  expect(only).not.toContain("<summary");
});

// Tanda 6: asking one person from their own row.
const withPerson = () =>
  teamData({
    members: [{ ...teamData().members[0], personId: uid(30) }],
  });
const askingTeam = [{ teamId, name: "Media" }];

it("offers to ask one person from their row, a date per button", async () => {
  mount(withPerson(), [], undefined, [], {}, [], false, askingTeam);
  const only = rowOf(await render(), "Ana Ficticia");
  expect(only).toContain("Consultar si puede");
  expect(only).toContain(`name="person" value="${uid(30)}"`);
  expect(only.match(/value="\d{4}-\d{2}-\d{2}" name="dates"/g)).toHaveLength(3);
  expect(only).toContain('name="extra"');
});

// Enter on the free date must not send the first Sunday too.
it("keeps the free date in its own form, apart from the date buttons", async () => {
  mount(withPerson(), [], undefined, [], {}, [], false, askingTeam);
  const forms = rowOf(await render(), "Ana Ficticia").split("</form>");
  const free = forms.find((f) => f.includes('name="extra"')) ?? "";
  const own = free.slice(free.lastIndexOf("<form"));
  expect(own).not.toContain('name="dates"');
  expect(own).toContain(`name="person" value="${uid(30)}"`);
});

it("does not offer to ask without the permission to ask this team", async () => {
  mount(withPerson());
  expect(await render()).not.toContain("Consultar si puede");
});

it("says the one-person request was sent, or that it was already there", async () => {
  mount(teamData());
  expect(await render({ ok: "consultada" })).toContain("Consulta enviada.");
  mount(teamData());
  expect(await render({ ok: "ya-consultada" })).toContain(
    "Ya tenía la consulta de ese día.",
  );
});

it("says a person without account already has an invitation on the way", async () => {
  mount(
    teamData(),
    [],
    undefined,
    [],
    {
      ...roster,
      directory_access_requests: [
        {
          id: uid(40),
          person_id: uid(31),
          email: "dora@example.invalid",
          status: "pending",
          expires_at: null,
          area_levels: [],
          requested_role: null,
          people: null,
        },
      ],
    },
    accounts,
  );
  expect(await render()).toContain("Sin cuenta · invitación pendiente");
});

it("does not call the team empty when it only has people without account", async () => {
  mount(teamData({ members: [] }), [], undefined, [], roster, accounts);
  const html = await render();
  expect(html).not.toContain("Todavía no hay personas en el equipo.");
  expect(withoutAccount(html)).toEqual(["Dora Ficticia"]);
});

it("marks nobody as without account when that read fails", async () => {
  mount(teamData(), [], undefined, [], roster, null);
  expect(withoutAccount(await render())).toEqual([]);
});

const bases = {
  meeting_bases: [
    {
      id: uid(50),
      name: "Ensayo de Media",
      weekdays: [4],
      start_local_time: "20:00:00",
      archived_at: null,
    },
  ],
};

it("lets a team lead manage the team's habitual meetings from here", async () => {
  mount(teamData(), [], undefined, [], bases);
  const html = await render();
  expect(html).toContain("Reuniones habituales");
  expect(html).toContain("Ensayo de Media · Jue · 20:00");
  expect(html).toContain("+ Nueva reunión habitual");
  // The scope is the team being shown: never chosen.
  expect(html).toContain(`name="teamId" value="${teamId}"`);
  expect(html).not.toContain("Alcance");
});

it("leaves habitual meetings to Ajustes for whoever can open it", async () => {
  mount(teamData(), [], undefined, [], bases, [], true);
  expect(await render()).not.toContain("Reuniones habituales");
});

it("offers no habitual meetings to whoever does not manage the team", async () => {
  mount(teamData({ canManageMembers: false }), [], undefined, [], bases);
  expect(await render()).not.toContain("Reuniones habituales");
});
