import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { AdminTabs, AdminViews } from "@/components/admin/admin-tabs";

const m = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
vi.mock("@/components/directory/access-forms", () => ({
  DirectoryRequestControls: () => null,
}));
import Admin from "../src/app/(interno)/administracion/page";

const uid = (n: number) =>
  `40000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const rows: Record<string, unknown[]> = {
  directory_access_requests: [],
  teams: [
    { id: uid(5), name: "Música", active: true },
    { id: uid(6), name: "Archivado", active: false },
  ],
  people: [],
  permission_grants: [
    { id: uid(20), subject_user_id: uid(2), permission: "plan", team_id: null },
  ],
};
let pendingRows: unknown[] = [];
let memberRows: unknown[] | null = null;
let inbox: unknown = true;
const mount = () => {
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: uid(1) },
    client: {
      rpc: (name: string) =>
        Promise.resolve({
          data: name === "list_team_join_requests" ? inbox : true,
          error: null,
        }),
      from: (table: string) => {
        const c: Record<string, unknown> = {};
        let notPending = false;
        for (const k of ["select", "eq", "order", "in"]) c[k] = () => c;
        c.neq = c.not = () => {
          notPending = true;
          return c;
        };
        c.then = (ok: (v: unknown) => unknown) =>
          Promise.resolve({
            error: null,
            data:
              table === "memberships" && notPending && memberRows
                ? memberRows
                : table === "memberships"
                  ? notPending
                    ? [
                        {
                          user_id: uid(1),
                          status: "approved",
                          profiles: {
                            display_name: "Damián",
                            person_id: null,
                            email: "d@x",
                          },
                        },
                        {
                          user_id: uid(2),
                          status: "approved",
                          profiles: {
                            display_name: "Ana",
                            person_id: null,
                            email: "a@x",
                          },
                        },
                      ]
                    : pendingRows
                  : (rows[table] ?? []),
          }).then(ok);
        return c;
      },
    },
  });
};
const render = async (params: Record<string, string> = {}) =>
  renderToStaticMarkup(await Admin({ searchParams: Promise.resolve(params) }));
beforeEach(() => {
  vi.resetAllMocks();
  pendingRows = [];
  memberRows = null;
});

it("renders the four sections with the current one marked", () => {
  const html = renderToStaticMarkup(AdminTabs({ current: "reportes" }));
  expect(html).toContain('aria-label="Secciones de administración"');
  for (const [label, href] of [
    ["Accesos", "/administracion"],
    ["Personas", "/administracion/personas"],
    ["Reportes", "/administracion/reportes"],
    ["Diagnóstico", "/administracion/diagnostico"],
  ])
    expect(html).toMatch(
      new RegExp(`href="${href}"[^>]*>${label}<|>${label}<`),
    );
  expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  expect(html).toMatch(
    /aria-current="page"[^>]*href="\/administracion\/reportes"/,
  );
});

it("replaces the three top buttons with the tabs on Accesos", async () => {
  mount();
  const html = await render();
  expect(html).toContain('aria-label="Secciones de administración"');
  expect(html).not.toContain(">Ver reportes<");
  expect(html).not.toContain(">Ver diagnóstico<");
  expect(html).not.toContain(">Personas y áreas<");
});

it("offers Editar acceso per account and folds the fine permissions", async () => {
  mount();
  const html = await render();
  expect(html).toContain(
    `href="/administracion/personas/${uid(2)}">Editar acceso<`,
  );
  const fold = html.indexOf("<summary>Permisos finos</summary>");
  expect(fold).toBeGreaterThan(-1);
  // Granular controls live inside the fold, after its summary.
  for (const text of ["Agregar permiso", "Vincular persona", "Revocar"])
    expect(html.indexOf(text)).toBeGreaterThan(fold);
  // Suspending stays in view, before the fold.
  expect(html.indexOf("Suspender acceso")).toBeGreaterThan(-1);
});

it("explains why the last administrator cannot be revoked", async () => {
  mount();
  const html = await render({ error: "ultimo-admin" });
  expect(html).toContain("último permiso de administración");
});

it("splits Accesos by task on a phone: Solicitudes by default, one view active", async () => {
  mount();
  const html = await render();
  expect(html).toContain('aria-label="Tareas de accesos"');
  expect(html).toMatch(
    /href="\/administracion\?vista=solicitudes"[^>]*>Solicitudes/,
  );
  expect(html).toMatch(/href="\/administracion\?vista=invitar"[^>]*>Invitar</);
  const active = (view: string) =>
    new RegExp(
      `data-view="${view}"[^>]*data-active="true"|data-active="true"[^>]*data-view="${view}"`,
    );
  expect(html).toMatch(active("solicitudes"));
  expect(html).not.toMatch(active("cuentas"));
  expect(html).not.toMatch(active("invitar"));
  // Every section is still rendered: desktop shows them all, nothing is removed.
  for (const text of [
    "Solicitudes pendientes",
    "Invitar a alguien",
    "Accesos solicitados desde Personas",
    "Cuentas y permisos",
  ])
    expect(html).toContain(text);
});

it("the chosen view comes from the URL and an unknown one falls back", async () => {
  mount();
  const cuentas = await render({ vista: "cuentas" });
  expect(cuentas).toMatch(/data-view="cuentas"[^>]*data-active="true"/);
  const unknown = await render({ vista: "otra" });
  expect(unknown).toMatch(/data-view="solicitudes"[^>]*data-active="true"/);
});

it("counts pending requests and accounts in the task tabs", () => {
  const html = renderToStaticMarkup(
    AdminViews({ current: "cuentas", pending: 3, accounts: 6 }),
  );
  expect(html).toContain("Solicitudes · 3");
  expect(html).toContain("Cuentas · 6");
  expect(html).not.toContain("Invitar ·");
  expect(html.match(/aria-current="page"/g)).toHaveLength(1);
});

it("task tabs and hiding apply only on phones", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  expect(css).toMatch(/\.admin-views \{ display: none; \}/);
  expect(css).toMatch(
    /@media \(max-width: 700px\) \{[\s\S]*?\.admin-views \{\s*display: flex;[\s\S]*?\.admin-view\[data-active="false"\] \{ display: none; \}/,
  );
});

it("states once what approving does and does not do, with no team field by default", async () => {
  pendingRows = [
    {
      id: uid(30),
      user_id: uid(3),
      status: "pending",
      profiles: { display_name: "Lucía", email: "l@x" },
    },
  ];
  mount();
  const html = await render();
  const text = html.replace(/<[^>]+>/g, "");
  const once = (s: string) => text.split(s).length - 1;
  expect(once("No te pone en ningún equipo: eso se asigna aparte.")).toBe(1);
  expect(text).toContain(
    "Aprobar da acceso a la aplicación y agrega los permisos del perfil elegido; no quita permisos anteriores.",
  );
  expect(text).not.toContain("Aprobar agrega permisos");
  expect(text).not.toContain("La aprobación agrega permisos iniciales");
  expect(html).toContain("Aprobar acceso");
  expect(html).not.toContain('name="teamId" aria-label="Equipo"');
});

it("offers only active teams in the permission scope and the approval, and no retired profiles", async () => {
  pendingRows = [
    {
      id: uid(31),
      user_id: uid(4),
      status: "pending",
      profiles: { display_name: "Marcos", email: "m@x" },
    },
  ];
  mount();
  const html = await render();
  expect(html).toContain("Toda la organización");
  expect(html).toContain("Música");
  expect(html).not.toContain("Archivado");
  expect(html).toContain('value="leader"');
  expect(html).not.toContain('value="editor"');
  expect(html).not.toContain('value="planner"');
  expect(html).not.toContain("El Editor gestiona");
});

it("does not show an empty «Solicitudes para sumarse a equipos» above the account requests", async () => {
  pendingRows = [
    {
      id: uid(32),
      user_id: uid(4),
      status: "pending",
      profiles: { display_name: "Marcos", email: "m@x" },
    },
  ];
  inbox = [];
  mount();
  try {
    const html = await render();
    expect(html).not.toContain("Solicitudes para sumarse a equipos");
    expect(html).toContain("Solicitudes pendientes");
    inbox = [{ id: uid(40), personName: "Marcos", teamName: "Música" }];
    expect(await render()).toContain("Solicitudes para sumarse a equipos");
  } finally {
    inbox = true;
  }
});

it("the second level of Accesos is underlined, not another row of pills", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  const block = css.match(/\.admin-views a \{[^}]*\}/)![0];
  expect(block).toContain("border-radius: 0");
  expect(block).toContain("border-bottom: 3px solid transparent");
  expect(css).toMatch(
    /\.admin-views a\[aria-current="page"\] \{\s*border-bottom-color: var\(--accent\)/,
  );
});

// V2 E13 · D4 (acta L2305): two accounts with the same visible name cannot be
// told apart in the list; the e-mail goes next to the name only then.
const account = (n: number, name: string, email: string) => ({
  user_id: uid(n),
  status: "approved",
  profiles: { display_name: name, person_id: null, email },
});
it("shows the e-mail of accounts that share a visible name", async () => {
  memberRows = [
    account(1, "Ana", "ana.uno@x"),
    account(2, "Ana", "ana.dos@x"),
    account(3, "Beto", "beto@x"),
  ];
  mount();
  const html = await render();
  expect(html).toContain("ana.uno@x");
  expect(html).toContain("ana.dos@x");
  expect(html).not.toContain("beto@x");
});
it("keeps the list as it was when no name repeats", async () => {
  memberRows = [account(1, "Ana", "ana@x"), account(2, "Beto", "beto@x")];
  mount();
  const html = await render();
  expect(html).not.toContain('data-testid="account-email"');
});

it("has a single way to invite: Administración points to Personas instead of its own account form", async () => {
  mount();
  const html = await render({ vista: "invitar" });
  expect(html).not.toContain("Alta o invitación");
  expect(html).not.toContain("Revisar invitación");
  expect(html).toMatch(/href="\/personas\?view=personas"[^>]*>Ir a Personas</);
  expect(html).toContain("Agregar persona");
});

import { readFileSync as readSource } from "node:fs";
it("ADM-4/ADM-14: las páginas de administración piden sus lecturas independientes en un solo lote", () => {
  const page = readSource("src/app/(interno)/administracion/page.tsx", "utf8");
  const batch = page.slice(page.indexOf("await Promise.all(["));
  for (const q of [
    "invitation_history",
    "loadTeamRequestInbox",
    "permission_grants",
  ])
    expect(batch.slice(0, batch.indexOf("]);"))).toContain(q);
  const reports = readSource(
    "src/app/(interno)/administracion/reportes/page.tsx",
    "utf8",
  );
  expect(reports).toMatch(
    /Promise\.all\(\[[\s\S]*admin_report[\s\S]*timing_report/,
  );
});
