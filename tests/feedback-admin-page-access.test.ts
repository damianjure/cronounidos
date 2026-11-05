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
