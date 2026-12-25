import { beforeEach, expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";

// Slice 13 (S6, S7): Mi equipo shows the drafts waiting for approval to whoever
// can publish, and the proposed tasks of the selected area.
const m = vi.hoisted(() => ({
  access: vi.fn(),
  nav: vi.fn(),
  rpcCalls: [] as string[],
  pending: { data: [] as unknown, error: null as unknown },
  prep: { data: null as unknown, error: null as unknown },
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/lib/nav-context", () => ({ loadNavContext: m.nav }));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
vi.mock("@/components/area/task-form", () => ({ TaskForm: () => null }));
import MyArea from "../src/app/(interno)/mi-area/page";

const uid = (n: number) =>
  `30000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const chain = (rows: unknown[]) => {
  const c: Record<string, unknown> = {};
  for (const k of ["select", "eq", "gte", "in", "order"]) c[k] = () => c;
  c.limit = () => Promise.resolve({ data: rows, error: null });
  c.maybeSingle = () => Promise.resolve({ data: rows[0] ?? null, error: null });
  c.then = (ok: (v: unknown) => unknown) =>
    Promise.resolve({ data: rows, error: null }).then(ok);
  return c;
};
const mount = (ctx: Record<string, unknown>) => {
  m.rpcCalls.length = 0;
  m.nav.mockResolvedValue({
    admin: false,
    special: null,
    programLevel: null,
    areas: [],
    ...ctx,
  });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: {
      rpc: (name: string) => {
        m.rpcCalls.push(name);
        if (name === "list_pending_reviews") return Promise.resolve(m.pending);
        if (name === "list_area_prep") return Promise.resolve(m.prep);
        return Promise.resolve({ data: [], error: null });
      },
      from: (table: string) =>
        chain(
          table === "teams"
            ? [
                { id: uid(10), name: "Programa", area_key: "program" },
                { id: uid(11), name: "Sonido", area_key: "sound" },
              ]
            : [
                {
                  id: uid(1),
                  title: "Encuentro A",
                  date: "2099-11-01",
                  status: "published",
                },
              ],
        ),
    },
  });
};
const render = async (params: Record<string, string> = {}) => {
  const { prelude } = await prerender(
    await MyArea({ searchParams: Promise.resolve(params) }),
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
const review = {
  meetingId: uid(1),
  title: "Domingo DEMO",
  date: "2099-11-08",
  submittedAt: "2099-11-05T12:00:00Z",
  submittedBy: "Persona Demo",
  stale: false,
};
beforeEach(() => {
  vi.resetAllMocks();
  m.pending = { data: [review], error: null };
  m.prep = { data: null, error: { message: "Forbidden" } };
});

it("shows the pending drafts with a link to the editor to the Programa Responsable", async () => {
  mount({
    programLevel: "responsible",
    areas: [{ teamId: uid(10), name: "Programa", level: "responsible" }],
  });
  const html = await render();
  expect(html).toContain("Borradores esperando aprobación");
  expect(html).toContain("Domingo DEMO");
  expect(html).toContain("Persona Demo");
  expect(html).toContain(`href="/cronograma/${uid(1)}"`);
});

it("marks a draft edited after it was sent", async () => {
  m.pending = { data: [{ ...review, stale: true }], error: null };
  mount({ admin: true });
  expect(await render()).toContain("Se editó después de enviarlo");
});

it("does not even ask for the inbox of a Colabora or a Solo ve", async () => {
  for (const level of ["collaborator"]) {
    mount({
      programLevel: level,
      areas: [{ teamId: uid(10), name: "Programa", level }],
    });
    const html = await render();
    expect(m.rpcCalls).not.toContain("list_pending_reviews");
    expect(html).not.toContain("Borradores esperando aprobación");
  }
});

it("reports a failed inbox query instead of showing it as empty", async () => {
  const notice = "No se pudieron cargar los borradores por aprobar";
  m.pending = { data: null, error: { message: "Forbidden" } };
  mount({ admin: true });
  let html = await render();
  expect(html).toContain(notice);
  expect(html).not.toContain("Borradores esperando aprobación");
  m.pending = { data: [{ nonsense: true }], error: null };
  mount({ admin: true });
  html = await render();
  expect(html).toContain(notice);
  expect(html).not.toContain("Borradores esperando aprobación");
});

it("shows neither the section nor an error when nothing is pending", async () => {
  m.pending = { data: [], error: null };
  mount({ admin: true });
  const html = await render();
  expect(html).not.toContain("Borradores esperando aprobación");
  expect(html).not.toContain("No se pudo cargar la bandeja");
});

it("does not report an inbox error to who never asks for the inbox", async () => {
  mount({
    programLevel: "collaborator",
    areas: [{ teamId: uid(10), name: "Programa", level: "collaborator" }],
  });
  expect(await render()).not.toContain("No se pudo cargar la bandeja");
});

const proposal = (over: Record<string, unknown> = {}) => ({
  id: uid(50),
  title: "Preparar el video",
  note: null,
  required: true,
  mine: false,
  canDecide: true,
  ...over,
});
const prep = (proposals: unknown[]) => ({
  meetingId: uid(1),
  teamId: uid(11),
  state: "pending",
  canManage: true,
  tasks: [],
  proposals,
});

it("lets who decides accept or reject a proposal of the selected area", async () => {
  m.prep = { data: prep([proposal()]), error: null };
  mount({
    programLevel: null,
    areas: [{ teamId: uid(11), name: "Sonido", level: "responsible" }],
  });
  const html = await render();
  expect(html).toContain("Propuestas de Coordinación");
  expect(html).toContain("Preparar el video");
  expect(html).toContain("Aceptar");
  expect(html).toContain("Rechazar");
});

it("shows a proposal read-only, without buttons, to who cannot decide", async () => {
  m.prep = {
    data: prep([proposal({ canDecide: false, mine: true })]),
    error: null,
  };
  mount({
    programLevel: "collaborator",
    areas: [
      { teamId: uid(10), name: "Programa", level: "collaborator" },
      { teamId: uid(11), name: "Sonido", level: "collaborator" },
    ],
  });
  const html = await render({ area: uid(11) });
  expect(html).toContain("Preparar el video");
  expect(html).toContain(
    "Enviada por vos · en espera del Responsable del equipo",
  );
  expect(html).not.toContain("Aceptar");
  expect(html).not.toContain("Rechazar");
});

it("offers to propose a task only from Programa to another area", async () => {
  m.prep = { data: prep([]), error: null };
  mount({
    programLevel: "responsible",
    areas: [
      { teamId: uid(10), name: "Programa", level: "responsible" },
      { teamId: uid(11), name: "Sonido", level: "collaborator" },
    ],
  });
  expect(await render({ area: uid(11) })).toContain("Proponer una tarea");
  expect(await render({ area: uid(10) })).not.toContain("Proponer una tarea");
  mount({
    programLevel: null,
    areas: [{ teamId: uid(11), name: "Sonido", level: "responsible" }],
  });
  expect(await render()).not.toContain("Proponer una tarea");
});
