import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("404");
  }),
}));
import Reports from "../src/app/(interno)/administracion/reportes/page";
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockImplementation(async (name: string) =>
    name === "has_permission"
      ? { data: true, error: null }
      : {
          data: {
            teams: [{ team: "Media", required: 4, confirmed: 3 }],
            people: [{ person: "Ana Ficticia", assignments: 5, declined: 1 }],
          },
          error: null,
        },
  );
});
it("shows coverage with a percentage and load per person for the chosen period", async () => {
  const html = renderToStaticMarkup(
    await Reports({
      searchParams: Promise.resolve({
        desde: "2029-01-01",
        hasta: "2029-03-31",
      }),
    }),
  );
  expect(m.rpc).toHaveBeenCalledWith("admin_report", {
    p_org: "org",
    p_from: "2029-01-01",
    p_to: "2029-03-31",
  });
  expect(html).toContain("<caption>Cobertura por equipo</caption>");
  expect(html).toContain("<td>Media</td><td>4</td><td>3</td><td>75%</td>");
  expect(html).toContain("<td>Ana Ficticia</td><td>5</td><td>1</td>");
});
it("is not available to someone without administration", async () => {
  m.rpc.mockResolvedValue({ data: false, error: null });
  await expect(Reports({ searchParams: Promise.resolve({}) })).rejects.toThrow(
    "404",
  );
});
it("defaults to the last 90 days and ignores malformed dates", async () => {
  const { reportRange } = await import("@/lib/reports");
  expect(reportRange({}, new Date("2029-04-01T12:00:00Z"))).toEqual({
    from: "2029-01-01",
    to: "2029-04-01",
  });
  expect(
    reportRange(
      { desde: "1/1/2029", hasta: "2029-02-01" },
      new Date("2029-04-01T12:00:00Z"),
    ),
  ).toEqual({
    from: "2029-01-01",
    to: "2029-02-01",
  });
});
