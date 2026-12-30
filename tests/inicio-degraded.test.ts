import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn(), from: vi.fn() }));
vi.mock("server-only", () => ({}));
// A failed read offers «Reintentar», which refreshes through the router.
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
// The Bandeja's number has its own tests; here nothing waits for an answer.
vi.mock("@/lib/bandeja-load", () => ({
  loadBandeja: async () => ({ failed: [] }),
}));
vi.mock("@/app/auth/actions", () => ({ signOut: vi.fn() }));
import Dashboard from "../src/app/(interno)/inicio/page";

type Result = { data?: unknown; error: unknown; count?: number | null };
const failure = { message: "boom", code: "XX000" };
function chain(result: Result) {
  const q: Record<string, unknown> = {
    then: (resolve: (value: Result) => unknown) => resolve(result),
  };
  for (const method of [
    "select",
    "eq",
    "gte",
    "in",
    "order",
    "limit",
    "is",
    "maybeSingle",
  ])
    q[method] = () => q;
  return q;
}
function setup(overrides: {
  notifications?: Result;
  upcoming?: Result;
  mine?: Result;
  can?: Result;
}) {
  m.from.mockImplementation((table: string) =>
    chain(
      table === "personal_notifications"
        ? (overrides.notifications ?? { count: 0, error: null })
        : (overrides.upcoming ?? { data: [], error: null }),
    ),
  );
  m.rpc.mockImplementation(async (name: string) =>
    name === "my_assignment_calendar"
      ? (overrides.mine ?? { data: [], error: null })
      : name === "onboarding_counts"
        ? { data: null, error: null }
        : (overrides.can ?? { data: false, error: null }),
  );
}
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "user", email: "ana@example.invalid" },
    client: { from: m.from, rpc: m.rpc },
  });
});
const render = async () => renderToStaticMarkup(await Dashboard({}));

it("keeps the page when one card query fails and flags only that card", async () => {
  setup({ upcoming: { data: null, error: failure } });
  const html = await render();
  expect(html).toContain("No se pudieron cargar las próximas reuniones");
  expect(html).toContain("Reintentar</button>");
  expect(html).not.toContain("No se pudieron cargar tus asignaciones");
});
it("flags assignments when my_assignment_calendar fails or is malformed", async () => {
  setup({ mine: { data: null, error: failure } });
  const failed = await render();
  expect(failed).toContain("No se pudieron cargar tus asignaciones");
  expect(failed).not.toContain("No tenés nada para responder");
  setup({ mine: { data: [{ nope: 1 }], error: null } });
  const malformed = await render();
  expect(malformed).toContain("No se pudieron cargar tus asignaciones");
  expect(malformed).toContain("Reintentar</button>");
});
it("renders even if every query fails", async () => {
  setup({
    notifications: { data: null, error: failure, count: null },
    upcoming: { data: null, error: failure },
    mine: { data: null, error: failure },
    can: { data: null, error: failure },
  });
  const html = await render();
  expect(html).toContain("<h1>Inicio</h1>");
  // Nothing could be read: never «Estás al día», and the errors stay visible.
  expect(html).not.toContain("Estás al día");
  expect(html).toContain("No se pudieron cargar tus asignaciones");
});
it("shows the happy path unchanged", async () => {
  setup({});
  const html = await render();
  expect(html).not.toContain("No pudimos cargar");
});

it("the welcome sits above the next step and does not repeat the assignment", async () => {
  setup({});
  const id = "11111111-1111-4111-8111-111111111111";
  const base = m.rpc.getMockImplementation()!;
  m.rpc.mockImplementation(async (name: string) =>
    name === "my_welcome"
      ? {
          data: {
            seen: false,
            special: null,
            areas: [{ team: "Música", level: "collaborator" }],
            next: {
              meetingId: id,
              title: "Domingo",
              date: "2029-10-07",
              detail: "Coro",
            },
          },
          error: null,
        }
      : base(name),
  );
  const html = await render();
  expect(html).toContain("Tu cuenta está lista");
  expect(html).toContain("Música");
  // The welcome is the one card of «Ahora»: first steps and «Ocultar» inside.
  expect(html.indexOf("Ahora")).toBeLessThan(
    html.indexOf("Tu cuenta está lista"),
  );
  expect(html).toContain(">Ocultar<");
  expect(html).not.toContain("Tu próxima asignación");
  expect(html).not.toContain("Confirmar participación");
  expect(html).not.toContain(`/cronograma/${id}/participantes`);
});
it("the assignments failure is said in the page only when loading them failed", async () => {
  setup({
    mine: { data: null, error: failure },
    can: { data: false, error: null },
  });
  const failed = await render();
  expect(failed).toContain("No se pudieron cargar tus asignaciones");
  setup({ can: { data: false, error: null } });
  expect(await render()).not.toContain(
    "No se pudieron cargar tus asignaciones",
  );
});

const profileRow = (row: unknown) =>
  m.from.mockImplementation((table: string) =>
    chain(
      table === "profiles"
        ? { data: row, error: null }
        : table === "personal_notifications"
          ? { count: 0, error: null }
          : { data: [], error: null },
    ),
  );

// «Completá tus datos» is enforced once, in requireAccess, for every internal
// page (tests/auth.test.ts). Inicio no longer repeats that redirect itself.
it("leaves the missing-data redirect to requireAccess instead of repeating it", async () => {
  setup({});
  profileRow({ display_name: "Ana", profile_completed_at: null });
  const html = await render();
  expect(html).toContain("Hola, Ana");
});
it("does not block when completion is unknown, and greets by first name without a duplicate avatar", async () => {
  setup({});
  profileRow({ display_name: "Ana Pérez", avatar_path: null });
  const html = await render();
  expect(html).toContain("Hola, Ana");
  expect(html).not.toContain(">AP<");
});

it("muestra una sola consulta por equipo con cada día, y si no se pudieron leer lo dice", async () => {
  setup({});
  const base = m.rpc.getMockImplementation()!;
  const rows = (answers: string[]) =>
    answers.map((answer, i) => ({
      team_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      team_name: "Sonido",
      date: `2029-12-0${i + 1}`,
      answer,
      auto_absence: false,
      responded_at: null,
    }));
  m.rpc.mockImplementation(async (name: string) =>
    name === "list_my_availability_requests"
      ? { data: rows(["pending", "can", "pending"]), error: null }
      : base(name),
  );
  const html = await render();
  // One card for the team with its two pending days (the Bandeja counts it as
  // one thing: tests/availability-grouped-asks.test.ts).
  expect(html.match(/Sonido te pregunta/g)).toHaveLength(1);
  expect(html.match(/¿Podés el/g)).toHaveLength(2);
  expect(html).not.toContain("Ver las 2 consultas");
  m.rpc.mockImplementation(async (name: string) =>
    name === "list_my_availability_requests"
      ? { data: null, error: failure }
      : base(name),
  );
  const failed = await render();
  expect(failed).toContain("No pudimos leer tus consultas de disponibilidad");
  expect(failed).not.toContain("te pregunta");
  m.rpc.mockImplementation(async (name: string) =>
    name === "list_my_availability_requests"
      ? { data: rows(["can", "cannot"]), error: null }
      : base(name),
  );
  expect(await render()).not.toContain("te pregunta");
});
it("pide hasta cuatro próximas reuniones", async () => {
  setup({});
  const limits: number[] = [];
  m.from.mockImplementation((table: string) => {
    const q = chain({ data: [], error: null, count: 0 });
    if (table === "meeting_list") q.limit = (n: number) => (limits.push(n), q);
    return q;
  });
  await render();
  expect(limits).toContain(4);
  expect(limits).not.toContain(3);
});

it("Programa ve hasta tres asuntos de la próxima reunión por prioridad, y si falla la lectura lo dice", async () => {
  const id = "11111111-1111-4111-8111-111111111111";
  setup({
    upcoming: {
      data: [{ id, title: "Domingo", date: "2029-11-22", status: "published" }],
      error: null,
    },
    can: { data: true, error: null },
  });
  const base = m.rpc.getMockImplementation()!;
  const attention = [
    { kind: "critical", label: "Consola · Sonido · sin asignar" },
    { kind: "required", label: "Bienvenida · Programa · por confirmar" },
    { kind: "task", label: "Preparar lecturas" },
  ];
  m.rpc.mockImplementation(async (name: string) =>
    name === "meeting_summary"
      ? { data: { attention }, error: null }
      : base(name),
  );
  const html = await render();
  expect(html).toContain("Consola · Sonido · sin asignar");
  expect(html).toContain("Bienvenida · Programa · por confirmar");
  expect(html).toContain("Preparar lecturas");
  expect(html.indexOf("Consola")).toBeLessThan(html.indexOf("Bienvenida ·"));
  expect(html).toContain(`href="/cronograma/${id}/resumen"`);
  m.rpc.mockImplementation(async (name: string) =>
    name === "meeting_summary" ? { data: null, error: failure } : base(name),
  );
  const failed = await render();
  expect(failed).toContain("No pudimos leer los asuntos de la próxima reunión");
  expect(failed).toContain(">Coordinación</");
  expect(failed).not.toContain("Consola · Sonido");
});

// R-15: an assigned task (overdue or not) shows up in Inicio.
const openTask = (over: Record<string, unknown> = {}) => ({
  taskId: "33333333-3333-4333-8333-333333333333",
  title: "Armar proyección",
  required: true,
  dueDate: "2020-01-01",
  overdue: true,
  meetingId: "11111111-1111-4111-8111-111111111111",
  meetingTitle: "Domingo 1",
  meetingDate: "2029-10-07",
  teamId: "22222222-2222-4222-8222-222222222222",
  teamName: "Media",
  ...over,
});
it("R-15: shows the assigned overdue task instead of «nada pendiente»", async () => {
  setup({});
  const base = m.rpc.getMockImplementation()!;
  m.rpc.mockImplementation(async (name: string) =>
    name === "my_open_tasks" ? { data: [openTask()], error: null } : base(name),
  );
  const html = await render();
  expect(html).toContain("Armar proyección");
  expect(html).toContain("Vencida");
  expect(html).toContain(
    'href="/mi-area?area=22222222-2222-4222-8222-222222222222&amp;meeting=11111111-1111-4111-8111-111111111111"',
  );
  // The task is a pending in «Para hacer», so Inicio is not «al día».
  expect(html).toContain("Para hacer");
  expect(html).toContain("Tarea · Domingo 1 ·");
  expect(html).not.toContain("Tus tareas ·");
  expect(html).not.toContain("Estás al día");
  expect(html).not.toContain("Nada pendiente");
});
// Changed 04/12/2026: a failed read used to be silent and read as up to date.
it("a failed read of tasks is said and never reads as «Estás al día»", async () => {
  setup({});
  const base = m.rpc.getMockImplementation()!;
  m.rpc.mockImplementation(async (name: string) =>
    name === "my_open_tasks" ? { data: null, error: failure } : base(name),
  );
  const html = await render();
  expect(html).toContain("No pudimos leer tus tareas");
  expect(html).not.toContain("Estás al día");
  expect(html).not.toContain("Vencida");
});

it("rendering Inicio never writes: no invitation claim, no person created", async () => {
  setup({});
  const html = await render();
  expect(html).toContain("<h1>Inicio</h1>");
  const called = m.rpc.mock.calls.map(([name]) => name);
  expect(called).not.toContain("claim_my_invitation");
  expect(called).not.toContain("ensure_my_person");
});
