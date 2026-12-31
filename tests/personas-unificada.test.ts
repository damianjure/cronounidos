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
  personasTabs,
  resolvePersonasView,
  safeReturn,
} from "@/lib/personas-tabs";
import { PersonasTabs } from "@/components/personas/personas-tabs";
import { PorAprobar } from "@/components/personas/por-aprobar";
import { Invitaciones } from "@/components/personas/invitaciones";
import { loadPorAprobar } from "@/lib/por-aprobar";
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
    // Reading a permission opens nothing: «read_people» only decides which teams
    // are counted (29/12/2026), with the rule the database already applies.
    const asked = [...page.matchAll(/p_permission: "([a-z_]+)"/g)].map(
      (x) => x[1],
    );
    expect(new Set(asked)).toEqual(
      new Set([
        "assign",
        "edit_roles",
        "administer",
        "manage_contacts",
        "read_people",
      ]),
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

describe("canonical person and account paths", () => {
  it("opens a linked person or an unlinked account directly", () => {
    expect(fichaPath(uid(9), uid(2))).toBe(`/personas/${uid(9)}`);
    expect(fichaPath(null, uid(2))).toBe(`/personas/${uid(2)}?cuenta=1`);
  });
  it("accounts actions only go back to the ficha or «Por aprobar», never to a free address", () => {
    const fallback = "/personas?view=por-aprobar";
    expect(safeReturn(`/personas/${uid(3)}`, fallback)).toBe(
      `/personas/${uid(3)}`,
    );
    expect(safeReturn(`/personas/${uid(3)}?cuenta=1`, fallback)).toBe(
      `/personas/${uid(3)}?cuenta=1`,
    );
    expect(safeReturn(fallback, "/x")).toBe(fallback);
    for (const bad of ["https://evil.test", "//evil.test", "/otra", null])
      expect(safeReturn(bad, fallback)).toBe(fallback);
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
    const list = readFileSync(
      "src/components/personas/por-aprobar.tsx",
      "utf8",
    );
    expect(list).toContain("<RejectAccount");
    const src = readFileSync(
      "src/components/personas/reject-account.tsx",
      "utf8",
    );
    expect(src).toContain("action={suspendMember}");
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
  const mount = (opts: {
    view: boolean;
    admin: boolean;
    account?: boolean;
    /** Admin refused it before it ever had access. */
    rejected?: boolean;
    name?: string;
    // What person_private_sheet answers; null = not in the audience.
    sheet?: unknown;
    sheetError?: boolean;
    noContact?: boolean;
  }) =>
    m.access.mockResolvedValue({
      state: "approved",
      orgId: "org",
      user: { id: uid(1) },
      client: {
        rpc: async (name: string, args: { p_permission?: string }) => {
          if (name === "can_view_people")
            return { data: opts.view, error: null };
          if (name === "person_private_sheet")
            return opts.sheetError
              ? { data: null, error: { code: "57014" } }
              : { data: opts.sheet ?? null, error: null };
          if (
            name === "directory_team_references" ||
            name === "person_link_targets"
          )
            return { data: [], error: null };
          if (name === "account_deletion_preview")
            return { data: { future_assignments: 0 }, error: null };
          return {
            data: args.p_permission === "administer" ? opts.admin : false,
            error: null,
          };
        },
        from: (table: string) => {
          const c: Record<string, unknown> = {};
          c.select = c.eq = c.order = c.in = c.neq = c.is = c.limit = () => c;
          const one: Record<string, unknown> = {
            people: person,
            person_contacts: opts.noContact
              ? null
              : { email: "ana@x.test", phone: null },
            memberships: {
              rejected_at: opts.rejected ? "2026-12-31T15:00:00Z" : null,
              status: "approved",
              profiles: {
                display_name: opts.name ?? "Ana",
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
    expect(html).toContain('aria-label="Equipos"');
    // The long explanations live once, folded, under «Cómo funciona».
    expect(html).toContain("Cómo funciona");
    expect(html).toContain("no dan permisos");
    expect(html).not.toContain("El rol no da permisos.");
    // A reader gets no functions from the base: saying «Sin funciones» would be false.
    expect(html).not.toContain("Sin funciones");
    expect(html).toMatch(
      /class="back-link"[^>]*href="\/personas\?view=personas"/,
    );
    expect(html).not.toContain("Volver a personas");
    expect(html).not.toContain("Permisos extra");
    expect(html).not.toContain("Eliminar cuenta");
    expect(html).not.toContain("Persona del directorio");
  });
  it("shows Acceso to Admin, with «Permisos extra» and «Eliminar cuenta» folded under «Avanzado»", async () => {
    mount({ view: true, admin: true, account: true });
    const html = await render();
    expect(html).toContain('aria-label="Acceso"');
    const advanced = html.indexOf("<summary>Avanzado</summary>");
    expect(advanced).toBeGreaterThan(-1);
    for (const text of [
      "Permisos extra",
      "Suman una acción sin cambiar el nivel.",
      "Agregar permiso",
      "Entiendo que es definitivo",
    ])
      expect(html.indexOf(text)).toBeGreaterThan(advanced);
    // The roles live in «Equipos»; this block only keeps Admin and Pastor.
    expect(html).not.toContain("Nivel en cada equipo");
    expect(html).not.toContain("Puede publicar");
    expect(html).toContain('name="special" value="admin"');
    expect(html).toContain("Solo participa");
    for (const text of ["Cuenta vinculada", "Persona del directorio"])
      expect(html.indexOf(text)).toBeGreaterThan(advanced);
    expect(html.indexOf("Guardar acceso")).toBeLessThan(advanced);
    expect(html).toContain("Pastor");
    // Short texts only: no constant «Hasta cuándo», one help for the sheet.
    expect(html).not.toContain("Hasta cuándo");
    expect(html).toContain("No borra la cuenta ni la persona.");
    expect(html).toContain(
      "No se puede deshacer. El directorio y el historial se conservan.",
    );
    expect(html.match(/Cómo funciona/g)).toHaveLength(1);
    expect(html).toContain("fecha de nacimiento");
  });
  it("a person without account says so", async () => {
    mount({ view: true, admin: true, account: false });
    const html = await render();
    expect(html).toContain("Sin cuenta vinculada");
    expect(html).toContain("Todavía sin cuenta");
  });
  describe("birthday, note and invitation", () => {
    const sheet = {
      own: false,
      note: "Prefiere ensayar de tarde.",
      birthday: { day: 14, month: 3, year: null },
      accountBirthday: null as {
        day: number;
        month: number;
        year: number | null;
      } | null,
      invitation: {
        account: false,
        request: null as unknown,
        link: null as unknown,
      },
    };
    const request = {
      status: "pending",
      sentAt: "2026-12-20T15:00:00Z",
      expiresAt: "2999-12-27T15:00:00Z",
      manage: null as string | null,
    };
    it("Admin, the Coordinador or the Responsable sees both, with a row to correct each", async () => {
      mount({ view: true, admin: false, sheet });
      const html = await render();
      expect(html).toContain('aria-label="Cumpleaños y nota"');
      expect(html).toContain("14/03");
      expect(html).toContain("Prefiere ensayar de tarde.");
      expect(html).toContain("Editar cumpleaños");
      expect(html).toContain("Editar nota interna");
    });
    it("whoever is outside the audience sees no trace of them", async () => {
      mount({ view: true, admin: false, sheet: null, noContact: true });
      const html = await render();
      for (const gone of ["Cumpleaños", "Nota interna", "nota", "cuenta"])
        expect(html, gone).not.toContain(gone);
    });
    it("a failed read says so and offers no editing", async () => {
      mount({ view: true, admin: true, sheetError: true });
      const html = await render();
      expect(html).toContain("No se pudieron cargar.");
      expect(html).toContain("No se pudo consultar su invitación.");
      for (const gone of [
        "Editar cumpleaños",
        "Editar nota interna",
        "Sin nota",
        "Sin cargar</dd><dt>Nota",
      ])
        expect(html, gone).not.toContain(gone);
    });
    it("a failed read is not announced to who may not be in the audience", async () => {
      mount({ view: true, admin: false, sheetError: true, noContact: true });
      const html = await render();
      expect(html).not.toContain("No se pudieron cargar");
      expect(html).not.toContain("Cumpleaños");
    });
    it("the birthday of the account shows who typed it and cannot be edited", async () => {
      const from = (year: number | null) => ({
        ...sheet,
        accountBirthday: { day: 1, month: 12, year },
      });
      mount({ view: true, admin: true, sheet: from(1990) });
      expect(await render()).toContain("01/12/1990");
      mount({ view: true, admin: false, sheet: from(null) });
      const html = await render();
      expect(html).toContain("01/12");
      expect(html).not.toContain("01/12/");
      expect(html).not.toContain("14/03");
      expect(html).toContain("Lo cargó Ana");
      expect(html).not.toContain("Editar cumpleaños");
      expect(html).toContain("Editar nota interna");
    });
    it("on their own ficha nobody sees that a note could exist", async () => {
      mount({ view: true, admin: false, sheet: { ...sheet, own: true } });
      const html = await render();
      expect(html).toContain('aria-label="Cumpleaños"');
      expect(html).not.toContain("Prefiere ensayar");
      expect(html).not.toMatch(/nota/i);
    });
    it("the Coordinador sees where the invitation stands, and acts only if they may", async () => {
      const at = (manage: string | null) => ({
        ...sheet,
        invitation: {
          account: false,
          request: { ...request, manage },
          link: null,
        },
      });
      mount({ view: true, admin: false, sheet: at(null) });
      let html = await render();
      expect(html).toContain("Invitación enviada el 20/12 · vence el 27/12");
      expect(html).not.toContain('data-actions="1"');
      mount({ view: true, admin: false, sheet: at(uid(30)) });
      html = await render();
      expect(html).toContain('data-actions="1"');
    });
    it("with an account there is no invitation to talk about", async () => {
      mount({
        view: true,
        admin: false,
        sheet: {
          ...sheet,
          invitation: { account: true, request, link: null },
        },
      });
      const html = await render();
      expect(html).not.toContain('aria-label="Acceso"');
      expect(html).not.toContain("Invitación enviada");
    });
  });
  it("names an unlinked account by what the person typed", async () => {
    mount({ view: true, admin: true, account: true, name: "Marta Ficticia" });
    const html = await render({ cuenta: "1" });
    expect(html).toContain("<h1>Marta Ficticia</h1>");
    expect(html).toContain("Sin persona vinculada");
  });
  it("a refused account came in without an invitation, as a waiting one", async () => {
    mount({ view: true, admin: true, account: true, rejected: true });
    const html = await render({ cuenta: "1" });
    expect(html).toContain("Entró sin invitación");
    expect(html).not.toContain("Sin persona vinculada");
  });
  it("keeps the generic title for an account that never typed a name", async () => {
    mount({ view: true, admin: true, account: true, name: "Nueva cuenta" });
    const html = await render({ cuenta: "1" });
    expect(html).toContain("<h1>Cuenta sin persona vinculada</h1>");
  });
  it("an unlinked account opens only for Admin", async () => {
    mount({ view: true, admin: false });
    await expect(render({ cuenta: "1" })).rejects.toThrow("404");
  });
});
