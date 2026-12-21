import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ access: vi.fn(), update: vi.fn() }));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
import { POST } from "@/app/api/bandeja/leido/route";

const NOTICE = "00000000-0000-4000-8000-000000000001";
const req = (body: unknown) =>
  new Request("http://x/api/bandeja/leido", {
    method: "POST",
    body: JSON.stringify(body),
  });
const calls: [string, unknown][] = [];
beforeEach(() => {
  vi.resetAllMocks();
  calls.length = 0;
  const q: Record<string, unknown> = {};
  q.is = (...a: unknown[]) => (calls.push(["is", a]), q);
  q.eq = (...a: unknown[]) => (calls.push(["eq", a]), q);
  q.then = (done: (v: unknown) => unknown) => done(m.update());
  m.update.mockReturnValue({ error: null });
  m.access.mockResolvedValue({
    state: "approved",
    user: { id: "u1" },
    client: {
      from: (t: string) => (calls.push(["from", t]), { update: () => q }),
    },
  });
});

it("marks only that notice of the caller as read", async () => {
  const res = await POST(req({ id: NOTICE }));
  expect(res.status).toBe(204);
  expect(calls).toContainEqual(["eq", ["id", NOTICE]]);
  expect(calls).toContainEqual(["eq", ["user_id", "u1"]]);
});
it("a failed write still answers 204: the person already navigated", async () => {
  m.update.mockReturnValue({ error: { message: "down" } });
  expect((await POST(req({ id: NOTICE }))).status).toBe(204);
});
it("refuses a body that is not a notice id, and an anonymous caller", async () => {
  expect((await POST(req({ id: "x" }))).status).toBe(400);
  m.access.mockResolvedValue({ state: "anonymous" });
  expect((await POST(req({ id: NOTICE }))).status).toBe(401);
});
