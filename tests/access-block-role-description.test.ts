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
