import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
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
  expect(html).toContain("Necesitás permiso de agenda o planificación");
  expect(html).toMatch(
    /aria-current="page" href="\/calendario\?month=2029-11">Calendario</,
  );
  expect(html).toContain('href="/cronograma?month=2029-11">Lista</a>');
  expect(html).not.toContain('aria-label="Cobertura del mes"');
  expect(m.rpc.mock.calls.map(([name]) => name)).toEqual([
    "calendar_subscription_status",
    "calendar_overview",
  ]);
});
