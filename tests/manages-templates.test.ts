import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ access: vi.fn(), nav: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
vi.mock("@/lib/nav-context", () => ({ loadNavContext: m.nav }));
import { managesTemplates } from "../src/lib/editor/server";

beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: { rpc: async () => ({ data: true, error: null }) },
  });
});
const nav = (over: Record<string, unknown>) =>
  m.nav.mockResolvedValue({ admin: false, programLevel: null, ...over });

it("Admin and the Coordinador keep the templates; an Integrante does not", async () => {
  nav({ admin: true });
  expect(await managesTemplates()).toBe(true);
  nav({ programLevel: "responsible" });
  expect(await managesTemplates()).toBe(true);
  nav({ programLevel: "collaborator" });
  expect(await managesTemplates()).toBe(false);
  nav({});
  expect(await managesTemplates()).toBe(false);
});

it("offers nothing when the role cannot be read", async () => {
  m.nav.mockResolvedValue(null);
  expect(await managesTemplates()).toBe(false);
  m.nav.mockRejectedValue(new Error("offline"));
  expect(await managesTemplates()).toBe(false);
});
