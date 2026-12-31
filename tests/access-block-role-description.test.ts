import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("404");
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
import { AccessBlock } from "../src/components/personas/access-block";

const USER = "11111111-1111-4111-8111-111111111111";
const MUSIC = "22222222-2222-4222-8222-222222222222";
const PROGRAM = "33333333-3333-4333-8333-333333333333";

const rows: Record<string, unknown> = {
  memberships: {
    status: "approved",
    profiles: { display_name: "Ana", email: "a@x.test", person_id: null },
  },
  people: [],
  teams: [
    { id: MUSIC, name: "Música", active: true, area_key: null },
    { id: PROGRAM, name: "Coordinación", active: true, area_key: "program" },
  ],
  area_roles: [
    { team_id: MUSIC, level: "responsible" },
    { team_id: PROGRAM, level: "collaborator" },
  ],
  special_roles: { role: "admin" },
  pastor_access: null,
  permission_grants: [],
};
function builder(table: string) {
  const b: Record<string, unknown> = {};
  b.select = () => b;
  b.order = () => b;
  b.eq = () => b;
  b.is = () => b;
  b.limit = () => b;
  b.in = () => b;
  b.maybeSingle = async () => ({ data: rows[table], error: null });
  b.then = (resolve: (v: unknown) => void) =>
    resolve({ data: rows[table], error: null });
  return b;
}
const rpc = vi.fn();
beforeEach(() => {
  rpc.mockReset();
  rpc.mockResolvedValue({ data: {}, error: null });
});
const render = async () =>
  renderToStaticMarkup(
    await AccessBlock({
      client: { rpc, from: builder } as never,
      orgId: "org",
      viewerId: "99999999-9999-4999-8999-999999999999",
      userId: USER,
    }),
  );

it("describes the level chosen in each team, naming the Coordinación roles", async () => {
  const html = await render();
  // Música: Responsable of a plain team.
  expect(html).toContain(
    "Arma su equipo: consulta disponibilidad, asigna puestos y suma o quita integrantes",
  );
  // Coordinación: Integrante of the program area is not a plain Integrante.
  expect(html).toContain("Integrante de Coordinación");
  expect(html).toContain(
    "Edita el borrador de la reunión y lo envía a revisión",
  );
  expect(html).not.toContain(
    "Recibe sus asignaciones, las confirma y marca su disponibilidad",
  );
});

it("describes the special role Admin when it is the current one", async () => {
  const html = await render();
  expect(html).toContain(
    "Todo lo anterior, más cuentas, permisos y nombrar Responsables en cualquier equipo",
  );
});

it("an account with roles shows them chosen and sends them back", async () => {
  const html = await render();
  expect(html).toContain(`name="area:${MUSIC}" value="responsible"`);
  expect(html).toContain(`name="area:${PROGRAM}" value="collaborator"`);
  expect(html).toContain('name="special" value="admin"');
  expect(html).toMatch(/<button[^>]*aria-pressed="true"[^>]*>Música<\/button>/);
  expect(html).toContain("Guardar acceso");
});

const TWIN = "44444444-4444-4444-8444-444444444444";
const OTHER = "55555555-5555-4555-8555-555555555555";
const asPending = (over: Record<string, unknown> = {}) => {
  rows.memberships = {
    status: "pending",
    profiles: {
      display_name: "Lucía Pérez",
      first_name: "Lucía",
      last_name: "Pérez",
      email: "l@x.test",
      person_id: null,
      ...over,
    },
  };
  rows.people = [
    { id: TWIN, first_name: "Lucia", last_name: "Perez" },
    { id: OTHER, first_name: "Marta", last_name: "Ruiz" },
  ];
  rows.person_contacts = [];
  rows.team_memberships = [];
  rows.profiles = [];
};

it("a new account is asked only for its team; the rest is folded", async () => {
  asPending({
    display_name: "Nora Castro",
    first_name: "Nora",
    last_name: "Castro",
  });
  const [areas, special] = [rows.area_roles, rows.special_roles];
  rows.area_roles = [];
  rows.special_roles = null;
  try {
    const html = await render();
    expect(html).toContain("¿En qué equipo sirve?");
    expect(html).toMatch(
      /<button[^>]*aria-pressed="false"[^>]*>Música<\/button>/,
    );
    expect(html).toMatch(/<button[^>]*>Aprobar<\/button>/);
    expect(html).toMatch(/<button[^>]*>Rechazar<\/button>/);
    // Nothing is chosen for them: approving now is refused (see the action).
    expect(html).not.toContain('name="area:');
    expect(html).toContain('name="approving" value="1"');
    const more = html.indexOf("<summary>Más opciones</summary>");
    expect(more).toBeGreaterThan(html.indexOf(">Aprobar<"));
    for (const text of ["> Admin<", "Pastor", "Unir con alguien ya cargado"])
      expect(html.replaceAll("/>", "/> ").indexOf(text)).toBeGreaterThan(more);
    for (const text of [
      "Persona del directorio",
      "Nivel en cada equipo",
      "Rol especial",
      "Avanzado",
      "Eliminar cuenta",
    ])
      expect(html).not.toContain(text);
  } finally {
    rows.area_roles = areas;
    rows.special_roles = special;
  }
});

it("says so when there is no team to choose", async () => {
  asPending({
    display_name: "Nora Castro",
    first_name: "Nora",
    last_name: "Castro",
  });
  const teams = rows.teams;
  rows.teams = [];
  const html = await render();
  rows.teams = teams;
  expect(html).toContain("Todavía no hay equipos activos.");
});

it("asks first about the person with the same name, naming the team", async () => {
  asPending();
  rows.team_memberships = [{ person_id: TWIN, team_id: MUSIC }];
  const html = await render();
  expect(html).toContain("¿Es Lucia Perez, de Música?");
  expect(html).toContain("Ya está en el directorio con el mismo nombre.");
  expect(html).toContain("Sí, aprobar");
  expect(html).toContain("No, es otra persona");
  // One question at a time.
  expect(html).not.toContain("¿En qué equipo sirve?");
  // Coordinación gives permissions: they are shown before approving.
  rows.team_memberships = [{ person_id: TWIN, team_id: PROGRAM }];
  expect(await render()).not.toContain("Sí, aprobar");
  // Without a team there is still something to ask after the yes.
  rows.team_memberships = [];
  const teamless = await render();
  expect(teamless).toContain("¿Es Lucia Perez?");
  expect(teamless).toContain("Sí, es la misma persona");
  expect(teamless).not.toContain("Sí, aprobar");
});

it("offers the person whose contact email is the account's", async () => {
  asPending({ display_name: "Lu", first_name: "Lu", last_name: "" });
  rows.person_contacts = [{ person_id: OTHER, email: "L@x.test" }];
  const html = await render();
  expect(html).toContain("con el mismo correo.");
  expect(html).not.toContain("con el mismo nombre.");
});

it("stays quiet when nobody matches or the match already has an account", async () => {
  asPending({
    display_name: "Nueva cuenta",
    first_name: null,
    last_name: null,
  });
  expect(await render()).not.toContain("Ya está en el directorio");
  asPending();
  rows.profiles = [{ person_id: TWIN }];
  const html = await render();
  expect(html).not.toContain("Ya está en el directorio");
  expect(html).toContain("¿En qué equipo sirve?");
});

it("an account already linked keeps its person when approved", async () => {
  asPending({ person_id: OTHER });
  const html = await render();
  expect(html).not.toContain("Ya está en el directorio");
  expect(html).toContain(`name="personId" value="${OTHER}"`);
});

it("a suspended account offers only «Reaprobar acceso», as the main button", async () => {
  const approved = rows.memberships;
  rows.memberships = { ...(approved as object), status: "suspended" };
  try {
    const html = await render();
    // The database refuses to save the roles of a suspended account.
    expect(html).not.toContain("Guardar acceso");
    expect(html).not.toContain("¿En qué equipo sirve?");
    expect(html).toContain(
      "Para cambiar sus roles, primero reaprobá el acceso.",
    );
    expect(html).toMatch(
      /<button(?![^>]*button-outline)[^>]*>Reaprobar acceso<\/button>/,
    );
  } finally {
    rows.memberships = approved;
  }
});

it("an approved account keeps «Guardar acceso»", async () => {
  rows.memberships = { ...(rows.memberships as object), status: "approved" };
  expect(await render()).toContain("Guardar acceso");
});

it("shows the phone the person left, only when there is one", async () => {
  const before = rows.memberships;
  const pending = (phone: string | null) => {
    rows.memberships = {
      status: "pending",
      profiles: {
        display_name: "Nora Castro",
        email: "nora@x.test",
        person_id: null,
        phone,
      },
    };
  };
  pending("11 5555 0142");
  expect(await render()).toMatch(
    /nora@x\.test<\/p><p class="muted">Teléfono: 11 5555 0142<\/p>/,
  );
  pending(null);
  expect(await render()).not.toContain("Teléfono");
  rows.memberships = before;
});
