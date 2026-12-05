import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  redirect: vi.fn((to: string) => {
    throw new Error(`redirect:${to}`);
  }),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  redirect: m.redirect,
  RedirectType: { replace: "replace" },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
import { resolveTaskReview } from "../src/app/(interno)/mi-area/actions";

const u = (n: number) => `1111111${n}-1111-4111-8111-111111111111`;
const [meeting, team, task, person, other] = [1, 2, 3, 4, 5].map(u);
const form = (over: Record<string, string> = {}) => {
  const f = new FormData();
  for (const [k, v] of Object.entries({ meeting, team, task, person, ...over }))
    f.set(k, v);
  return f;
};
const run = (f: FormData) =>
  resolveTaskReview(f).catch((e: Error) => e.message);
beforeEach(() => {
  m.rpc.mockReset().mockResolvedValue({ error: null });
  m.access.mockResolvedValue({ state: "approved", client: { rpc: m.rpc } });
});

it("«Quitar de la tarea» calls the database without a replacement", async () => {
  expect(await run(form({ intent: "remove" }))).toContain(
    "ok=revision-quitada",
  );
  expect(m.rpc).toHaveBeenCalledWith("resolve_task_review", {
    p_task: task,
    p_person: person,
    p_replacement: null,
  });
});

it("«Reasignar» sends the chosen person", async () => {
  expect(await run(form({ intent: "reassign", replacement: other }))).toContain(
    "ok=revision-cambio",
  );
  expect(m.rpc).toHaveBeenCalledWith("resolve_task_review", {
    p_task: task,
    p_person: person,
    p_replacement: other,
  });
});

it("«Reasignar» with nobody chosen is a mistake: nothing is removed", async () => {
  expect(await run(form({ intent: "reassign", replacement: "" }))).toContain(
    "error=revision",
  );
  expect(m.rpc).not.toHaveBeenCalled();
});

it("a malformed form never reaches the database", async () => {
  expect(await run(form({ task: "x", intent: "remove" }))).toContain(
    "error=datos",
  );
  expect(m.rpc).not.toHaveBeenCalled();
});

it("a refusal from the database ends as the shared error", async () => {
  m.rpc.mockResolvedValue({ error: { message: "Forbidden" } });
  expect(await run(form({ intent: "remove" }))).toContain("error=tarea");
});
