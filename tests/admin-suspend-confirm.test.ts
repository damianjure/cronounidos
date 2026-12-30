import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Error(`redirect:${url}`);
  }),
}));
vi.mock("@/lib/auth", () => ({
  requireAdmin: vi.fn(async () => ({ rpc: m.rpc })),
}));
import { suspendMember } from "@/app/(interno)/administracion/actions";

const ORG = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";
const form = (extra: Record<string, string> = {}) => {
  const f = new FormData();
  f.set("orgId", ORG);
  f.set("userId", USER);
  for (const [k, v] of Object.entries(extra)) f.set(k, v);
  return f;
};
const run = async (f: FormData) => {
  try {
    await suspendMember(f);
  } catch (e) {
    return (e as Error).message;
  }
  return "no-redirect";
};
beforeEach(() => {
  vi.clearAllMocks();
  m.rpc.mockResolvedValue({ error: null });
});

it("without the confirmation it suspends nothing", async () => {
  expect(await run(form())).toContain("error=confirmar");
  expect(m.rpc).not.toHaveBeenCalled();
});
it("confirmed, it suspends", async () => {
  expect(await run(form({ confirmed: "1" }))).toContain("ok=suspendido");
  expect(m.rpc).toHaveBeenCalledWith("set_member_status", {
    p_org: ORG,
    p_user: USER,
    p_status: "suspended",
  });
});
it("invalid data keeps its previous answer", async () => {
  expect(await run(form({ userId: "x", confirmed: "1" }))).toContain(
    "error=datos",
  );
});
