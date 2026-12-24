import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn(), from: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("404");
  }),
}));
import People from "../src/app/(interno)/personas/page";
import Person from "../src/app/(interno)/personas/[id]/page";

beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "11111111-1111-4111-8111-111111111111" },
    client: { rpc: m.rpc, from: m.from },
  });
  m.rpc.mockResolvedValue({ data: false, error: null });
  m.from.mockImplementation(() => {
    const chain: Record<string, unknown> = {};
    chain.select = chain.eq = chain.maybeSingle = () => chain;
    chain.order = () => Promise.resolve({ data: [], error: null });
    chain.then = (resolve: (value: unknown) => unknown) =>
      Promise.resolve({ data: [], error: null }).then(resolve);
    return chain;
  });
});

it("answers the shared 404 when no people tab is authorized", async () => {
  await expect(People({ searchParams: Promise.resolve({}) })).rejects.toThrow(
    "404",
  );
  expect(m.rpc).toHaveBeenCalledWith("can_view_people", { p_org: "org" });
  expect(m.rpc).toHaveBeenCalledWith("has_permission", {
    p_org: "org",
    p_permission: "administer",
    p_team: null,
  });
});

it("answers the shared 404 before loading an unlinked account record", async () => {
  await expect(
    Person({
      params: Promise.resolve({
        id: "11111111-1111-4111-8111-111111111111",
      }),
      searchParams: Promise.resolve({ cuenta: "1" }),
    }),
  ).rejects.toThrow("404");
  expect(m.rpc).toHaveBeenCalledTimes(2);
  expect(m.from).not.toHaveBeenCalled();
});
