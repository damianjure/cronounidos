import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("404");
  }),
}));
import AdminFeedback from "../src/app/(interno)/feedback/admin/page";

beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockResolvedValue({ data: false, error: null });
});

it("answers the shared 404 before loading private feedback", async () => {
  await expect(
    AdminFeedback({ searchParams: Promise.resolve({}) }),
  ).rejects.toThrow("404");
  expect(m.rpc).toHaveBeenCalledTimes(1);
});

it("shows an empty state instead of zero totals when a meeting has no requests", async () => {
  const meetingId = "11111111-1111-4111-8111-111111111111";
  const chain = (data: unknown) => {
    const q: Record<string, unknown> = {
      then: (resolve: (v: unknown) => void) => resolve({ data, error: null }),
    };
    for (const k of ["select", "eq", "in", "order"]) q[k] = () => q;
    return q;
  };
  m.rpc.mockImplementation(async (name: string) =>
    name === "has_permission"
      ? { data: true, error: null }
      : { data: [], error: null },
  );
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: {
      rpc: m.rpc,
      from: (table: string) =>
        chain(
          table === "meetings"
            ? [
                {
                  id: meetingId,
                  title: "Reunión de prueba",
                  date: "2026-11-01",
                },
              ]
            : [],
        ),
    },
  });
  const { renderToStaticMarkup } = await import("react-dom/server");
  const html = renderToStaticMarkup(
    await AdminFeedback({ searchParams: Promise.resolve({}) }),
  );
  expect(html).toContain("Todavía no hay solicitudes para esta reunión.");
  expect(html).toContain("diez minutos después del cierre");
  expect(html).not.toContain("0 respuestas de 0 solicitudes");
});
