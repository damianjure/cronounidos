import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const T1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const m = vi.hoisted(() => ({
  rpc: vi.fn(),
  roles: vi.fn(),
  access: vi.fn(),
  dismissed: false,
  admin: false,
  linked: true,
  assignments: [] as unknown[],
  asked: [] as unknown[],
  members: 1,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
// The Bandeja's number has its own tests; here nothing waits for an answer.
vi.mock("@/lib/bandeja-load", () => ({
  loadBandeja: async () => ({ failed: [] }),
}));
vi.mock("@/lib/nav-context", () => ({ loadNavContext: m.roles }));
vi.mock("@/app/auth/actions", () => ({ signOut: vi.fn() }));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import Dashboard from "../src/app/(interno)/inicio/page";

const plain = (html: string) =>
  html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const person = {
  display_name: "Ana Pérez",
  profile_completed_at: "2026-11-01T00:00:00Z",
  person_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
};
beforeEach(() => {
  vi.resetAllMocks();
  m.dismissed = false;
  m.admin = false;
  m.linked = true;
  m.assignments = [];
  m.asked = [];
  m.members = 1;
  m.roles.mockResolvedValue({ admin: false, special: null, areas: [] });
  m.rpc.mockImplementation(async (name: string) => {
    if (name === "has_permission") return { data: m.admin, error: null };
    if (name === "my_assignment_calendar")
      return { data: m.assignments, error: null };
    if (name === "list_my_availability_requests")
      return { data: m.asked, error: null };
    if (name === "onboarding_counts")
      return {
        data: { teams: 0, people: 0, roles: 0, meetings: 0, members: 1 },
        error: null,
      };
    if (name === "list_area_team")
      return {
        data: {
          members: Array.from({ length: m.members }, (_, i) => ({
            userId: `cccccccc-cccc-4ccc-8ccc-${String(i).padStart(12, "0")}`,
            name: "Persona ficticia",
            level: "collaborator",
            faculties: [],
          })),
          candidates: [],
        },
        error: null,
      };
    if (name === "can_edit_meetings") return { data: false, error: null };
    return { data: null, error: null };
  });
  const chain = {
    select: () => chain,
    eq: () => chain,
    gte: () => chain,
    in: () => chain,
    order: () => chain,
    limit: () => Promise.resolve({ data: [], error: null }),
  };
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "user" },
    client: {
      rpc: (n: string, a: unknown) => m.rpc(n, a),
      from: (t: string) =>
        t === "personal_notifications"
          ? {
              select: () => ({
                is: () => Promise.resolve({ error: null, count: 0 }),
              }),
            }
          : t === "first_steps_dismissals"
            ? {
                select: () => ({
                  eq: () => ({
                    maybeSingle: () =>
                      Promise.resolve({
                        data: m.dismissed ? { user_id: "user" } : null,
                        error: null,
                      }),
                  }),
                }),
              }
            : t === "profiles"
              ? {
                  select: () => ({
                    eq: () => ({
                      maybeSingle: () =>
                        Promise.resolve({
                          // linked comes from the profile, never a write.
                          data: {
                            ...person,
                            person_id: m.linked ? person.person_id : null,
                          },
                          error: null,
                        }),
                    }),
                  }),
                }
              : chain,
    },
  });
});
const render = async () => plain(renderToStaticMarkup(await Dashboard({})));
const soon = new Date(Date.now() + 3 * 86400000).toISOString();
const row = {
  assignment_id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
  ends_at: soon,
  team: "Música",
  role: "Guitarra",
  activity: null,
  status: "pending",
  meeting_id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
  title: "Reunión",
  starts_at: soon,
};

it("Integrante sin persona: ve el paso de vincular y nada global", async () => {
  m.linked = false;
  const t = await render();
  expect(t).toContain("Primeros pasos");
  expect(t).toContain("Vincular tu cuenta a tu persona");
  expect(t).not.toContain("Crear los equipos");
  expect(t).not.toContain("Invitar a tu equipo");
});

it("Integrante con persona y nada pendiente: no hay tarjeta", async () => {
  expect(await render()).not.toContain("Primeros pasos");
});

it("una asignación ya confirmada no cuenta como pendiente", async () => {
  m.assignments = [{ ...row, status: "confirmed" }];
  expect(await render()).not.toContain("Responder tus asignaciones");
});

it("Integrante con persona y una asignación: pide responderla", async () => {
  m.assignments = [row];
  const t = await render();
  expect(t).toContain("Primeros pasos");
  expect(t).toContain("Responder tus asignaciones");
  expect(t).not.toContain("Vincular tu cuenta");
});

it("Responsable con un solo miembro: ve invitar al equipo", async () => {
  m.roles.mockResolvedValue({
    admin: false,
    special: null,
    areas: [{ teamId: T1, name: "Música", level: "responsible" }],
  });
  const t = await render();
  expect(t).toContain("Invitar a tu equipo desde «Equipo»");
});

it("Responsable con equipo armado: el paso se marca solo", async () => {
  m.members = 3;
  m.roles.mockResolvedValue({
    admin: false,
    special: null,
    areas: [{ teamId: T1, name: "Música", level: "responsible" }],
  });
  expect(await render()).not.toContain("Primeros pasos");
});

it("descartada: no se muestra", async () => {
  m.linked = false;
  m.dismissed = true;
  expect(await render()).not.toContain("Primeros pasos");
});

it("Administrador: sigue viendo los pasos de siempre", async () => {
  m.admin = true;
  m.roles.mockResolvedValue({ admin: true, special: null, areas: [] });
  const t = await render();
  expect(t).toContain("Cargar a las personas");
  expect(t).not.toContain("Descartar");
});
