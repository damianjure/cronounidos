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

it("keeps every control of the form: names, options and save button", async () => {
  const html = await render();
  expect(html).toContain(`name="area:${MUSIC}"`);
  expect(html).toContain(`name="area:${PROGRAM}"`);
  expect(html).toContain('name="special"');
  expect(html).toContain("Sin rol en este equipo");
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
  rows.profiles = [];
};

it("offers the person with the same name before approving unlinked", async () => {
  asPending();
  const html = await render();
  expect(html).toContain("¿Ya está en el directorio?");
  expect(html).toContain("mismo nombre");
  expect(html).toContain("Usar esta persona");
  // Approving without linking needs the explicit answer, also without JS.
  expect(html).toMatch(/<input[^>]*type="checkbox"[^>]*required/);
  expect(html).toContain("Es otra persona");
});

it("offers the person whose contact email is the account's", async () => {
  asPending({ display_name: "Lu", first_name: "Lu", last_name: "" });
  rows.person_contacts = [{ person_id: OTHER, email: "L@x.test" }];
  const html = await render();
  expect(html).toContain("mismo correo");
  expect(html).not.toContain("mismo nombre");
});

it("stays quiet when nobody matches or the match already has an account", async () => {
  asPending({
    display_name: "Nueva cuenta",
    first_name: null,
    last_name: null,
  });
  expect(await render()).not.toContain("¿Ya está en el directorio?");
  asPending();
  rows.profiles = [{ person_id: TWIN }];
  const html = await render();
  expect(html).not.toContain("¿Ya está en el directorio?");
  expect(html).not.toContain("Es otra persona");
});

it("stays quiet when the account is already linked", async () => {
  asPending({ person_id: OTHER });
  expect(await render()).not.toContain("¿Ya está en el directorio?");
});

it("a suspended account offers only «Reaprobar acceso», as the main button", async () => {
  const approved = rows.memberships;
  rows.memberships = { ...(approved as object), status: "suspended" };
  try {
    const html = await render();
    // The database refuses to save the roles of a suspended account.
    expect(html).not.toContain("Guardar acceso");
    expect(html).not.toContain("Nivel en cada equipo");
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
