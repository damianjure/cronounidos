import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/lib/diagnostics", () => ({ recordDiagnostic: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
import { readLive } from "../src/lib/live-actions";

beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
});

it("keeps invalid and unpublished resources separate from permission denial", async () => {
  const invalid = await readLive("not-a-uuid");
  expect(invalid).toMatchObject({
    ok: false,
    denied: false,
    unavailable: true,
  });
  expect(m.access).not.toHaveBeenCalled();

  m.rpc.mockResolvedValue({
    data: null,
    error: { code: "CU224", message: "Published meeting required" },
  });
  const unpublished = await readLive("11111111-1111-4111-8111-111111111111");
  expect(unpublished).toMatchObject({
    ok: false,
    denied: false,
    unavailable: true,
  });

  m.rpc.mockResolvedValue({
    data: null,
    error: { code: "42501", message: "Forbidden" },
  });
  const forbidden = await readLive("11111111-1111-4111-8111-111111111111");
  expect(forbidden).toMatchObject({ ok: false, denied: true });
});
