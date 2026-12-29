import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Revisión RLS del 10/12/2026: «Agregar persona» y «Quitar del equipo»
// salían según «asignar» del equipo, pero la base decide con
// `can_edit_team_list`. Los botones siguen la regla de la base; las funciones
// de la persona en el equipo siguen siendo de «asignar».
const m = vi.hoisted(() => ({
  access: vi.fn(),
  params: new URLSearchParams(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("404");
  },
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
  usePathname: () => "/personas",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => m.params,
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import People from "../src/app/(interno)/personas/page";

const team = "11111111-1111-4111-8111-000000000001";
const person = "11111111-1111-4111-8111-000000000002";
const membership = "11111111-1111-4111-8111-000000000003";

const tables: Record<string, unknown[]> = {
  people: [
    { id: person, first_name: "Ana", last_name: "Ficticia", active: true },
  ],
  teams: [{ id: team, name: "Música", active: true, area_key: "music" }],
  team_memberships: [{ id: membership, team_id: team, person_id: person }],
};

function mount(
  assignOnTeam: boolean,
  editList: boolean,
  globalAssign = false,
  addable = team,
) {
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "11111111-1111-4111-8111-0000000000aa" },
    client: {
      rpc: async (name: string, args: Record<string, unknown>) => {
        if (name === "can_view_people") return { data: true, error: null };
        if (name === "directory_team_references")
          return {
            data: [{ person_id: person, label: "Música" }],
            error: null,
          };
        if (name === "can_edit_team_list")
          return { data: editList && args.p_team === team, error: null };
        if (name === "list_addable_teams")
          return {
            data: editList
              ? [
                  {
                    id: addable,
                    name: "Música",
                    areaKey: "music",
                    mode: "direct",
                    confirmer: null,
                    create: null,
                    invite: false,
                  },
                ]
              : [],
            error: null,
          };
        if (name === "has_permission")
          return {
            data:
              args.p_permission === "assign"
                ? args.p_team === team
                  ? assignOnTeam
                  : globalAssign
                : false,
            error: null,
          };
        return { data: false, error: null };
      },
      from: (table: string) => {
        // Any query method returns the same chain; awaiting it yields the rows.
        const result = { data: tables[table] ?? [], error: null };
        const chain: unknown = new Proxy(() => chain, {
          get: (_t, key) =>
            key === "then"
              ? (ok: (v: unknown) => unknown) =>
                  Promise.resolve(result).then(ok)
              : () => chain,
        });
        return chain;
      },
    },
  });
}

const render = async () =>
  renderToStaticMarkup(
    await People({
      searchParams: Promise.resolve({ view: "equipos", team }),
    }),
  );

// «Quitar del equipo» vive dentro de la hoja que se abre al tocar la fila, así
// que acá se prueba lo visible: «Agregar persona» y si la fila abre la hoja
// (botón) o lleva a la ficha (enlace). El botón de quitar lo cubre
// tests/team-member-manage.test.ts.
const opensSheet = (html: string) => html.includes('<button type="button"');
const linksToFile = (html: string) =>
  html.includes(`href="/personas/${person}"`);

describe("/personas: lo visible de la nómina sigue la regla de la base", () => {
  beforeEach(() => vi.resetAllMocks());

  it("«asignar» del equipo sin poder editar la nómina: no ve «Agregar persona»", async () => {
    mount(true, false);
    const html = await render();
    expect(html).toContain("Ana");
    expect(html).not.toContain("Agregar persona");
    expect(opensSheet(html)).toBe(true); // las funciones siguen siendo suyas
  });

  it("quien puede editar la nómina (p. ej. «Manejar integrantes») ve «Agregar persona» y abre la hoja", async () => {
    mount(false, true);
    const html = await render();
    expect(html).toContain("Agregar persona");
    expect(opensSheet(html)).toBe(true);
  });

  it("«Asignar puestos» de la organización (asignar derivado) sin poder editar la nómina: no ve «Agregar persona»", async () => {
    mount(true, false, true);
    const html = await render();
    expect(html).toContain("Ana");
    expect(html).not.toContain("Agregar persona");
  });

  it("«Manejar integrantes» sola, sin ningún «asignar»: ve «Agregar persona»", async () => {
    mount(false, true, false);
    expect(await render()).toContain("Agregar persona");
  });

  it("puede sumar gente en otro equipo, pero no en este: no ve «Agregar persona» acá", async () => {
    mount(true, true, false, "22222222-2222-4222-8222-222222222222");
    expect(await render()).not.toContain("Agregar persona");
  });

  it("con las dos cosas, todo como antes", async () => {
    mount(true, true);
    const html = await render();
    expect(html).toContain("Agregar persona");
    expect(opensSheet(html)).toBe(true);
  });

  it("sin ninguna de las dos, no ve «Agregar» y la fila lleva a la ficha", async () => {
    mount(false, false);
    const html = await render();
    expect(html).not.toContain("Agregar persona");
    expect(opensSheet(html)).toBe(false);
    expect(linksToFile(html)).toBe(true);
  });
});

// Permisos 3b: «Editar funciones» de un Integrante de Programa es un permiso
// global, pero la base solo lo acepta en Programa y en sus equipos.
function mountRoles(onTeam: boolean, general: boolean) {
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "11111111-1111-4111-8111-0000000000aa" },
    client: {
      rpc: async (name: string, args: Record<string, unknown>) => {
        if (name === "can_view_people") return { data: true, error: null };
        if (name === "directory_team_references")
          return { data: [], error: null };
        if (name === "can_edit_roles_in")
          return {
            data: args.p_team === team ? onTeam : general,
            error: null,
          };
        if (name === "has_permission")
          return { data: args.p_permission === "edit_roles", error: null };
        return { data: false, error: null };
      },
      from: (table: string) => {
        const result = { data: tables[table] ?? [], error: null };
        const chain: unknown = new Proxy(() => chain, {
          get: (_t, key) =>
            key === "then"
              ? (ok: (v: unknown) => unknown) =>
                  Promise.resolve(result).then(ok)
              : () => chain,
        });
        return chain;
      },
    },
  });
}

describe("/personas: equipos y roles siguen la regla de la base", () => {
  beforeEach(() => vi.resetAllMocks());

  it("con «Editar funciones» global sin alcance sobre el equipo: no ve cómo editarlo", async () => {
    mountRoles(false, false);
    const html = await render();
    expect(html).toContain("Funciones del equipo");
    expect(html).not.toContain("Gestionar equipo");
    expect(html).not.toContain("Agregar función");
    expect(html).not.toContain("Agregar función general");
    // Creating teams is still allowed; that button lives on the team list.
    const list = renderToStaticMarkup(
      await People({ searchParams: Promise.resolve({ view: "equipos" }) }),
    );
    expect(list).toContain("Equipo nuevo");
  });

  it("con alcance sobre el equipo: lo gestiona y agrega roles", async () => {
    mountRoles(true, false);
    const html = await render();
    expect(html).toContain("Gestionar equipo");
    expect(html).toContain("Agregar función");
    expect(html).not.toContain("Agregar función general");
  });
});

// Audit 29/12/2026: the list counted the few rows that arrive of a team the
// account cannot read. The figures follow the database's own rule.
describe("/personas › Equipos: los números siguen lo que la cuenta puede leer", () => {
  beforeEach(() => vi.resetAllMocks());
  const mine = "11111111-1111-4111-8111-000000000005";
  const rowsOf = async (reads: (team: string | null) => boolean) => {
    const own: Record<string, unknown[]> = {
      ...tables,
      teams: [
        { id: team, name: "Música", active: true, area_key: "music" },
        { id: mine, name: "Sonido", active: true, area_key: "sound" },
      ],
      team_memberships: [
        { id: membership, team_id: team, person_id: person },
        { id: `${membership.slice(0, -1)}9`, team_id: mine, person_id: person },
      ],
      roles: [{ id: "r", team_id: mine, name: "Consola", active: true }],
      area_roles: [
        {
          team_id: mine,
          level: "responsible",
          teams: { name: "Sonido", area_key: "sound" },
        },
      ],
    };
    m.access.mockResolvedValue({
      state: "approved",
      orgId: "org",
      user: { id: "11111111-1111-4111-8111-0000000000aa" },
      client: {
        rpc: async (name: string, args: Record<string, unknown>) => ({
          data:
            name === "can_view_people"
              ? true
              : name === "directory_team_references"
                ? [{ person_id: person, label: "Responsable · Música" }]
                : name === "has_permission" &&
                    args.p_permission === "read_people"
                  ? reads(args.p_team as string | null)
                  : false,
          error: null,
        }),
        from: (table: string) => {
          const result = { data: own[table] ?? [], error: null };
          const chain: unknown = new Proxy(() => chain, {
            get: (_t, key) =>
              key === "then"
                ? (ok: (v: unknown) => unknown) =>
                    Promise.resolve(result).then(ok)
                : () => chain,
          });
          return chain;
        },
      },
    });
    const html = renderToStaticMarkup(
      await People({ searchParams: Promise.resolve({ view: "equipos" }) }),
    );
    return [...html.matchAll(/<small>(.*?)<\/small>/g)].map((x) => x[1]);
  };

  it("un Responsable cuenta su equipo y del ajeno ve quién lo lleva", async () => {
    expect(await rowsOf((id) => id === mine)).toEqual([
      "Responsable: Ana Ficticia",
      "1 integrante · 1 función",
    ]);
  });
  it("quien lee toda la iglesia cuenta todos", async () => {
    expect(await rowsOf(() => true)).toEqual([
      "1 integrante · 0 funciones",
      "1 integrante · 1 función",
    ]);
  });
});

describe("/personas: un rol en uso no se elimina", () => {
  const TEXT =
    "Esta función está en uso y no se puede eliminar. Podés desactivarla desde Editar.";
  const refused = async (query: Record<string, string>) => {
    mount(true, true);
    m.params = new URLSearchParams(query);
    const html = renderToStaticMarkup(
      await People({ searchParams: Promise.resolve(query) }),
    );
    m.params = new URLSearchParams();
    return html;
  };

  it("lo dice una sola vez, junto a los roles del equipo", async () => {
    const html = await refused({
      view: "equipos",
      team,
      section: "roles",
      error: "rol-uso",
    });
    expect(html.split(TEXT)).toHaveLength(2);
    expect(html.match(/role="alert"/g)).toHaveLength(1);
    const at = html.indexOf(TEXT);
    expect(html.lastIndexOf("directory-team-section", at)).toBeGreaterThan(-1);
    expect(html.indexOf("Funciones del equipo")).toBeGreaterThan(at);
  });

  it("un rol general, que no tiene equipo, lo dice arriba", async () => {
    const html = await refused({ view: "equipos", error: "rol-uso" });
    expect(html.split(TEXT)).toHaveLength(2);
    expect(html.match(/role="alert"/g)).toHaveLength(1);
  });
});
