import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn(), from: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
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
const render = async () => renderToStaticMarkup(await Dashboard());

it("keeps the page when one card query fails and flags only that card", async () => {
  setup({ upcoming: { data: null, error: failure } });
  const html = await render();
  expect(html).toContain("Tus asignaciones");
  expect(html).toContain("Tu próximo paso");
  expect(html).toContain("No pudimos cargar las próximas reuniones");
  expect(html).not.toContain("No pudimos cargar tus asignaciones");
});
it("flags assignments when my_assignment_calendar fails or is malformed", async () => {
  setup({ mine: { data: null, error: failure } });
  const failed = await render();
  expect(failed).toContain("No pudimos cargar tus asignaciones");
  expect(failed).not.toContain("No tenés nada para responder");
  setup({ mine: { data: [{ nope: 1 }], error: null } });
  expect(await render()).toContain("No pudimos cargar tus asignaciones");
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
  expect(html).toContain("Tu próximo paso");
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
  expect(html.indexOf("Tu cuenta está lista")).toBeLessThan(
    html.indexOf("Tu próximo paso"),
  );
  expect(html).not.toContain("Tu próxima asignación");
  expect(html).not.toContain("Confirmar participación");
  expect(html).not.toContain(`/cronograma/${id}/participantes`);
});
it("the assignments fold opens only when loading them failed", async () => {
  setup({
    mine: { data: null, error: failure },
    can: { data: false, error: null },
  });
  const failed = await render();
  const fold = (html: string) =>
    html.slice(
      html.lastIndexOf("<details", html.indexOf(`id="assignments-title"`)),
      html.indexOf(`id="assignments-title"`),
    );
  expect(fold(failed)).toContain("open");
  setup({ can: { data: false, error: null } });
  expect(fold(await render())).not.toContain("open");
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

it("sends an account that has not completed its data to the profile form", async () => {
  setup({});
  profileRow({ display_name: "Ana", profile_completed_at: null });
  await expect(render()).rejects.toMatchObject({
    digest: expect.stringContaining("/completar-perfil"),
  });
});
it("does not block when completion is unknown, and greets with the initials when there is no photo", async () => {
  setup({});
  profileRow({ display_name: "Ana Pérez", avatar_path: null });
  const html = await render();
  expect(html).toContain("Hola, Ana");
  expect(html).toContain(">AP<");
});
