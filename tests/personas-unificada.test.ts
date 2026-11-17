import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { prerender } from "react-dom/static";
import { readFileSync } from "node:fs";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  inbox: { rows: [] as unknown[], error: null as string | null },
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
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
vi.mock("@/components/confirm-form", async () => {
  const React = await import("react");
  return {
    ConfirmForm: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("form", { "data-confirm": "1" }, children),
  };
});
vi.mock("@/components/directory/access-forms", async () => {
  const React = await import("react");
  return {
    DirectoryRequestControls: ({ status }: { status: string }) =>
      React.createElement("i", { "data-controls": status }),
    InvitationActions: () => React.createElement("i", { "data-actions": "1" }),
  };
});
vi.mock("@/lib/team-request-inbox", () => ({
  loadTeamRequestInbox: async () => m.inbox,
}));
vi.mock("@/components/team-request-inbox", async () => {
  const React = await import("react");
  return {
    TeamRequestInbox: () => React.createElement("section", null, "TEAMINBOX"),
  };
});
vi.mock("@/components/directory/contact-form", () => ({
  ContactForm: () => null,
}));
vi.mock("@/components/directory/directory-form", () => ({
  DirectoryForm: () => null,
}));
vi.mock("@/components/directory/team-functions-form", () => ({
  TeamFunctionsForm: () => null,
}));
vi.mock("@/components/invitation-history", () => ({
  InvitationHistory: () => null,
}));

import {
  fichaPath,
  legacyAdminView,
  personasTabs,
  resolvePersonasView,
  safeReturn,
} from "@/lib/personas-tabs";
import { PersonasTabs } from "@/components/personas/personas-tabs";
import { PorAprobar } from "@/components/personas/por-aprobar";
import { Invitaciones } from "@/components/personas/invitaciones";
import { loadPorAprobar } from "@/lib/por-aprobar";
import Admin from "../src/app/(interno)/administracion/page";
import AdminPeople from "../src/app/(interno)/administracion/personas/page";
import AdminMemberCard from "../src/app/(interno)/administracion/personas/[userId]/page";
import Ficha from "../src/app/(interno)/personas/[id]/page";

const uid = (n: number) =>
  `50000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("tabs by role", () => {
  const keys = (canViewPeople: boolean, canAdmin: boolean) =>
    personasTabs({ canViewPeople, canAdmin }).map((t) => t.key);
  it("Admin sees the four tabs, in order", () => {
    expect(keys(true, true)).toEqual([
      "personas",
      "equipos",
      "por-aprobar",
      "invitaciones",
    ]);
    expect(personasTabs({ canViewPeople: true, canAdmin: true })[2].label).toBe(
      "Por aprobar",
    );
  });
  it("whoever can read people but is not Admin sees only Personas and Equipos", () => {
    // Producción (solo lectura), Responsable de un equipo and Colabora all land
    // here: can_view_people decides, as it does today.
    expect(keys(true, false)).toEqual(["personas", "equipos"]);
  });
  it("never shows a tab the person cannot use, and none at all means no page", () => {
    expect(keys(false, true)).toEqual(["por-aprobar", "invitaciones"]);
    expect(keys(false, false)).toEqual([]);
    expect(resolvePersonasView("personas", [])).toBeNull();
  });
  it("an unknown or forbidden tab falls back to the first one the person has", () => {
    const tabs = personasTabs({ canViewPeople: true, canAdmin: false });
    expect(resolvePersonasView("invitaciones", tabs)).toBe("personas");
    expect(resolvePersonasView("por-aprobar", tabs)).toBe("personas");
    expect(resolvePersonasView("equipos", tabs)).toBe("equipos");
    expect(resolvePersonasView(undefined, tabs)).toBe("personas");
  });
  it("the tab bar shows the pending number only on «Por aprobar» and hides itself with one tab", () => {
    const tabs = personasTabs({ canViewPeople: true, canAdmin: true });
    const html = renderToStaticMarkup(
      PersonasTabs({ tabs, current: "por-aprobar", pending: 2 }),
    );
    expect(html).toMatch(/Por aprobar<span class="personas-count">2<\/span>/);
    expect(html.match(/personas-count/g)).toHaveLength(1);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toContain('href="/personas?view=invitaciones"');
    expect(
      renderToStaticMarkup(
        PersonasTabs({
          tabs: tabs.slice(0, 1),
          current: "personas",
          pending: null,
        }),
      ),
    ).toBe("");
  });
});

describe("read permissions do not change", () => {
  const page = readFileSync("src/app/(interno)/personas/page.tsx", "utf8");
  it("the page still asks can_view_people and «administer», and no new permission", () => {
    expect(page).toContain('rpc("can_view_people"');
    expect(page).toContain('p_permission: "administer"');
    expect(page).toContain("personasTabs({");
    // The only permissions read are the ones the screen already read.
    const asked = [...page.matchAll(/p_permission: "([a-z_]+)"/g)].map(
      (x) => x[1],
    );
    expect(new Set(asked)).toEqual(
      new Set(["assign", "edit_roles", "administer", "manage_contacts"]),
    );
  });
  it("the ficha asks the same two answers before showing anything", () => {
    const ficha = readFileSync(
      "src/app/(interno)/personas/[id]/page.tsx",
      "utf8",
    );
    expect(ficha).toContain('rpc("can_view_people"');
    expect(ficha).toContain('rpc("administer")');
    expect(ficha).toContain("if (!canView && !canAdmin) notFound();");
  });
});

describe("old routes", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    m.inbox = { rows: [], error: null };
  });
  const asAdmin = (isAdmin: boolean, profile: unknown = null) =>
    m.access.mockResolvedValue({
      state: "approved",
      orgId: "org",
      user: { id: uid(1) },
      client: {
        rpc: async () => ({ data: isAdmin, error: null }),
        from: () => {
          const c: Record<string, unknown> = {};
          c.select = c.eq = () => c;
          c.maybeSingle = async () => ({ data: profile, error: null });
          return c;
        },
      },
    });
  const go = async (p: Promise<unknown>) =>
    p.then(
      () => "no redirect",
      (e: Error) => e.message,
    );
  it("/administracion goes to «Por aprobar» and carries the notice", async () => {
    asAdmin(true);
    expect(await go(Admin({ searchParams: Promise.resolve({}) }))).toBe(
      "REDIRECT /personas?view=por-aprobar",
    );
    expect(
      await go(
        Admin({
          searchParams: Promise.resolve({ ok: "aprobado", error: "x" }),
        }),
      ),
    ).toBe("REDIRECT /personas?view=por-aprobar&error=x&ok=aprobado");
  });
  it("«?vista=» maps to the tab that holds it", () => {
    expect(legacyAdminView("solicitudes")).toBe("por-aprobar");
    expect(legacyAdminView("invitar")).toBe("invitaciones");
    expect(legacyAdminView("cuentas")).toBe("personas");
    expect(legacyAdminView("otra")).toBe("por-aprobar");
  });
  it("/administracion/personas goes to the people list", async () => {
    asAdmin(true);
    expect(
      await go(
        AdminPeople({ searchParams: Promise.resolve({ ok: "eliminada" }) }),
      ),
    ).toBe("REDIRECT /personas?view=personas&ok=eliminada");
  });
  it("whoever is not Admin still gets the 404 on the old addresses", async () => {
    asAdmin(false);
    expect(await go(Admin({ searchParams: Promise.resolve({}) }))).toBe("404");
    expect(await go(AdminPeople({ searchParams: Promise.resolve({}) }))).toBe(
      "404",
    );
    expect(
      await go(
        AdminMemberCard({
          params: Promise.resolve({ userId: uid(2) }),
          searchParams: Promise.resolve({}),
        }),
      ),
    ).toBe("404");
  });
  it("the old ficha opens the ficha of the linked person, or the account when unlinked", async () => {
    asAdmin(true, { person_id: uid(9) });
    expect(
      await go(
        AdminMemberCard({
          params: Promise.resolve({ userId: uid(2) }),
          searchParams: Promise.resolve({ ok: "ficha" }),
        }),
      ),
    ).toBe(`REDIRECT /personas/${uid(9)}?ok=ficha`);
    asAdmin(true, null);
    expect(
      await go(
        AdminMemberCard({
          params: Promise.resolve({ userId: uid(2) }),
          searchParams: Promise.resolve({}),
        }),
      ),
    ).toBe(`REDIRECT /personas/${uid(2)}?cuenta=1`);
    expect(fichaPath(null, uid(2))).toBe(`/personas/${uid(2)}?cuenta=1`);
  });
  it("accounts actions only go back to the ficha or «Por aprobar», never to a free address", () => {
    expect(safeReturn(`/personas/${uid(3)}`, "/administracion")).toBe(
      `/personas/${uid(3)}`,
    );
    expect(safeReturn("/personas?view=por-aprobar", "/x")).toBe(
      "/personas?view=por-aprobar",
    );
    for (const bad of ["https://evil.test", "//evil.test", "/otra", null])
      expect(safeReturn(bad, "/administracion")).toBe("/administracion");
  });
});

describe("«Por aprobar»", () => {
  const data = (
    extra: Partial<Awaited<ReturnType<typeof loadPorAprobar>>> = {},
  ) => ({
    pendingAccounts: [
      {
        userId: uid(2),
        personId: null,
        name: "Marta Ruiz",
        email: "marta@x.test",
      },
    ],
    unlinked: [],
    teamRequests: { rows: [], error: null },
    count: 1,
    ...extra,
  });
  it("lists each request with «Revisar» (to its ficha) and «Rechazar» (confirmed, back to the tab)", () => {
    const html = renderToStaticMarkup(
      PorAprobar({ data: data(), orgId: "org" }),
    );
    expect(html).toContain("Marta Ruiz");
    expect(html).toContain("marta@x.test");
    expect(html).toContain(`href="/personas/${uid(2)}?cuenta=1"`);
    expect(html).toMatch(/>Revisar</);
    expect(html).toMatch(/data-confirm="1"[\s\S]*>Rechazar</);
    expect(html).toContain('name="ret" value="/personas?view=por-aprobar"');
    expect(html).not.toContain("TEAMINBOX");
  });
  it("shows the team requests only when there are some, and says when nothing waits", () => {
    expect(
      renderToStaticMarkup(
        PorAprobar({
          data: data({ teamRequests: { rows: [{}] as never, error: null } }),
          orgId: "org",
        }),
      ),
    ).toContain("TEAMINBOX");
    expect(
      renderToStaticMarkup(
        PorAprobar({
          data: data({ pendingAccounts: [], count: 0 }),
          orgId: "org",
        }),
      ),
    ).toContain("No hay nada por aprobar.");
  });
  it("the account rejected goes through the existing suspend action, checked by the database", () => {
    const src = readFileSync("src/components/personas/por-aprobar.tsx", "utf8");
    expect(src).toContain("suspendMember");
    const actions = readFileSync(
      "src/app/(interno)/administracion/actions.ts",
      "utf8",
    );
    expect(actions).toContain('p_status: "suspended"');
  });
  it("counts accounts and team requests once, leaves out invited ones, lists unlinked accounts apart", async () => {
    m.inbox = { rows: [{}, {}], error: null };
    const table: Record<string, unknown[]> = {
      memberships: [],
      directory_access_requests: [
        { user_id: uid(4), status: "pending" },
        { user_id: uid(5), status: "approved" },
      ],
    };
    const pending = [
      {
        id: "m1",
        user_id: uid(3),
        profiles: { display_name: "Lucía", email: "l@x", person_id: null },
      },
      {
        id: "m2",
        user_id: uid(4),
        profiles: { display_name: "Invitado", email: "i@x", person_id: null },
      },
    ];
    const accounts = [
      {
        user_id: uid(1),
        status: "approved",
        profiles: { display_name: "Yo", email: null, person_id: null },
      },
      {
        user_id: uid(6),
        status: "approved",
        profiles: {
          display_name: "Sin vincular",
          email: "s@x",
          person_id: null,
        },
      },
      {
        user_id: uid(7),
        status: "suspended",
        profiles: { display_name: "Vinculada", email: null, person_id: uid(8) },
      },
    ];
    const client = {
      from: (name: string) => {
        let status: string | null = null;
        const c: Record<string, unknown> = {};
        c.select = () => c;
        c.eq = (col: string, v: string) => {
          if (col === "status") status = v;
          return c;
        };
        c.in = () => {
          status = "listed";
          return c;
        };
        c.then = (ok: (v: unknown) => unknown) =>
          Promise.resolve({
            error: null,
            data:
              name === "memberships"
                ? status === "pending"
                  ? pending
                  : accounts
                : (table[name] ?? []),
          }).then(ok);
        return c;
      },
    };
    const out = await loadPorAprobar(client as never, "org", uid(1));
    expect(out.pendingAccounts.map((p) => p.name)).toEqual(["Lucía"]);
    expect(out.count).toBe(3);
    expect(out.unlinked.map((p) => p.name)).toEqual(["Sin vincular"]);
  });
});

describe("«Invitaciones»", () => {
  const request = (n: number, status: string, extra = {}) => ({
    id: uid(n),
    person_id: uid(60 + n),
    email: `p${n}@x.test`,
    requested_role: "member",
    special_role: null,
    area_levels: null,
    team_id: null,
    status,
    user_id: status === "approved" ? uid(70 + n) : null,
    people: { first_name: `Persona${n}`, last_name: "Prueba" },
    ...extra,
  });
  const client = (rows: unknown[]) => ({
    rpc: async () => ({ data: [], error: null }),
    from: (table: string) => {
      const c: Record<string, unknown> = {};
      c.select = c.eq = c.order = () => c;
      c.then = (ok: (v: unknown) => unknown) =>
        Promise.resolve({
          error: null,
          data:
            table === "directory_access_requests"
              ? rows
              : table === "teams"
                ? [{ id: uid(5), name: "Música" }]
                : [],
        }).then(ok);
      return c;
    },
  });
  it("keeps every invitation with its controls and the «Invitar a alguien» entry", async () => {
    const html = renderToStaticMarkup(
      await Invitaciones({
        client: client([
          request(1, "pending"),
          request(2, "approved"),
        ]) as never,
        orgId: "org",
        invite: createElement("button", null, "Invitar a alguien"),
      }),
    );
    expect(html).toContain("Invitar a alguien");
    expect(html).toContain("Persona1 Prueba");
    expect(html).toContain("Persona2 Prueba");
    expect(html).toContain('data-controls="pending"');
    expect(html).toContain('data-controls="approved"');
    // Renew / cancel only for a live invitation.
    expect(html.match(/data-actions="1"/g)).toHaveLength(1);
    expect(html).toContain(
      "Quien recibe una invitación entra directo; sin invitación, la cuenta queda por aprobar.",
    );
  });
  it("the three states are the ones the invitation already has", () => {
    const forms = readFileSync(
      "src/components/directory/access-forms.tsx",
      "utf8",
    );
    for (const label of [
      "Invitación enviada",
      "Esperando que active su cuenta",
      "Acceso aprobado",
    ])
      expect(forms).toContain(label);
  });
  it("says when nothing was sent, and drops the texts the wireframe removed", async () => {
    const html = renderToStaticMarkup(
      await Invitaciones({
        client: client([]) as never,
        orgId: "org",
        invite: null,
      }),
    );
    expect(html).toContain("No hay invitaciones enviadas.");
    for (const gone of [
      "Gestionar invitaciones y accesos",
      "Administración puede mostrar un número mayor",
      "Solo administración puede invitar",
    ])
      expect(html).not.toContain(gone);
  });
});

describe("the ficha", () => {
  const person = {
    id: uid(9),
    first_name: "Ana",
    last_name: "Prueba",
    active: true,
  };
  const mount = (opts: { view: boolean; admin: boolean; account?: boolean }) =>
    m.access.mockResolvedValue({
      state: "approved",
      orgId: "org",
      user: { id: uid(1) },
      client: {
        rpc: async (name: string, args: { p_permission?: string }) => {
          if (name === "can_view_people")
            return { data: opts.view, error: null };
          if (name === "account_deletion_preview")
            return { data: { future_assignments: 0 }, error: null };
          return {
            data: args.p_permission === "administer" ? opts.admin : false,
            error: null,
          };
        },
        from: (table: string) => {
          const c: Record<string, unknown> = {};
          c.select = c.eq = c.order = c.in = c.neq = () => c;
          const one: Record<string, unknown> = {
            people: person,
            person_contacts: { email: "ana@x.test", phone: null },
            memberships: {
              status: "approved",
              profiles: {
                display_name: "Ana",
                email: "ana@x.test",
                person_id: uid(9),
              },
            },
          };
          c.maybeSingle = async () => ({
            data: one[table] ?? null,
            error: null,
          });
          const many: Record<string, unknown[]> = {
            teams: [{ id: uid(5), name: "Música", active: true }],
            team_memberships: [
              { id: uid(20), team_id: uid(5), person_id: uid(9) },
            ],
            profiles: opts.account
              ? [{ user_id: uid(2), approved_at: "2026-01-01" }]
              : [],
            ...(opts.account
              ? { memberships: [{ user_id: uid(2), status: "approved" }] }
              : {}),
          };
          c.then = (ok: (v: unknown) => unknown) =>
            Promise.resolve({ error: null, data: many[table] ?? [] }).then(ok);
          return c;
        },
      },
    });
  // The ficha holds an async server component (Acceso): prerender waits for it.
  const render = async (query: Record<string, string> = {}) => {
    const { prelude } = await prerender(
      await Ficha({
        params: Promise.resolve({ id: uid(9) }),
        searchParams: Promise.resolve(query),
      }),
    );
    return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
  };
  beforeEach(() => vi.resetAllMocks());
  it("does not exist for whoever can neither read people nor administer", async () => {
    mount({ view: false, admin: false });
    await expect(render()).rejects.toThrow("404");
  });
  it("shows Contacto and Equipos y rol to a reader, and no Acceso", async () => {
    mount({ view: true, admin: false });
    const html = await render();
    expect(html).toContain("Contacto");
    expect(html).toContain("ana@x.test");
    expect(html).toContain("Equipos y rol");
    expect(html).toContain("El rol no da permisos.");
    expect(html).not.toContain("Permisos finos");
    expect(html).not.toContain("Eliminar cuenta");
    expect(html).not.toContain("Persona del directorio");
  });
  it("shows Acceso to Admin, with «Permisos finos» and «Eliminar cuenta» folded under «Avanzado»", async () => {
    mount({ view: true, admin: true, account: true });
    const html = await render();
    expect(html).toContain('aria-label="Acceso"');
    const advanced = html.indexOf("<summary>Avanzado</summary>");
    expect(advanced).toBeGreaterThan(-1);
    for (const text of [
      "Permisos finos",
      "Agregar permiso",
      "Entiendo que es definitivo",
    ])
      expect(html.indexOf(text)).toBeGreaterThan(advanced);
    // Approving, the levels and the special role stay in view, before the fold.
    expect(html.indexOf("Nivel en cada equipo")).toBeLessThan(advanced);
    expect(html.indexOf("Guardar acceso")).toBeLessThan(advanced);
    expect(html).toContain("Pastor");
  });
  it("a person without account says so", async () => {
    mount({ view: true, admin: true, account: false });
    expect(await render()).toContain("Sin cuenta vinculada.");
  });
  it("an unlinked account opens only for Admin", async () => {
    mount({ view: true, admin: false });
    await expect(render({ cuenta: "1" })).rejects.toThrow("404");
  });
});
