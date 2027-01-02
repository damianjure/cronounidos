import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn(), teams: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/lib/rehearsal-meeting", () => ({
  loadMyResponsibleTeams: m.teams,
}));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({}),
}));
import Calendar from "../src/app/(interno)/calendario/page";

it("mantiene el selector y el mes cuando el calendario está prohibido", async () => {
  m.rpc.mockImplementation((name: string) =>
    Promise.resolve(
      name === "calendar_overview"
        ? { data: null, error: { code: "42501", message: "Forbidden" } }
        : { data: null, error: null },
    ),
  );
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  const html = renderToStaticMarkup(
    await Calendar({ searchParams: Promise.resolve({ month: "2029-11" }) }),
  );
  expect(html).toContain("No tenés permiso para ver el calendario");
  expect(html).toMatch(
    /aria-current="page" href="\/calendario\?month=2029-11">Calendario</,
  );
  expect(html).toContain('href="/cronograma?month=2029-11">Lista</a>');
  expect(html).not.toContain('href="/cobertura');
  expect(m.rpc.mock.calls.map(([name]) => name)).toEqual([
    "calendar_subscription_status",
    "calendar_overview",
  ]);
});

it.each([
  ["leads a team without planning", false, [{ id: "t", name: "Sonido" }], true],
  ["leads no team", false, [], false],
  ["plans every meeting", true, [{ id: "t", name: "Sonido" }], false],
])(
  "«Reunión de equipo» for whoever %s: %s",
  async (_name, plans, teams, shown) => {
    m.teams.mockResolvedValue(teams);
    m.rpc.mockImplementation((name: string) =>
      Promise.resolve({
        data:
          name === "calendar_overview"
            ? { meetings: [], upcoming: [] }
            : name === "can_edit_meetings"
              ? plans
              : null,
        error: null,
      }),
    );
    m.access.mockResolvedValue({
      state: "approved",
      orgId: "org",
      client: { rpc: m.rpc },
    });
    const html = renderToStaticMarkup(
      await Calendar({ searchParams: Promise.resolve({ month: "2029-11" }) }),
    );
    expect(html.includes("Reunión de equipo")).toBe(shown);
  },
);
