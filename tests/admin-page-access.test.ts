import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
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
  m.rpc.mockResolvedValue({ data: false, error: null });
});

it("answers the shared 404 before loading administration data", async () => {
  await expect(Reports({ searchParams: Promise.resolve({}) })).rejects.toThrow(
    "404",
  );
  expect(m.rpc).toHaveBeenCalledTimes(1);
});
