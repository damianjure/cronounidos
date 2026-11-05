import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("404");
  }),
}));
import AdminPeople from "../src/app/(interno)/administracion/personas/page";
import AdminMemberCard from "../src/app/(interno)/administracion/personas/[userId]/page";

beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockResolvedValue({ data: false, error: null });
});

it("answers the shared 404 before loading the people list", async () => {
  await expect(
    AdminPeople({ searchParams: Promise.resolve({}) }),
  ).rejects.toThrow("404");
  expect(m.rpc).toHaveBeenCalledTimes(1);
});

it("answers the shared 404 before loading a member record", async () => {
  await expect(
    AdminMemberCard({
      params: Promise.resolve({
        userId: "11111111-1111-4111-8111-111111111111",
      }),
      searchParams: Promise.resolve({}),
    }),
  ).rejects.toThrow("404");
  expect(m.rpc).toHaveBeenCalledTimes(1);
});
