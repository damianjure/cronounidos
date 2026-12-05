import { beforeEach, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({
  context: vi.fn(),
  access: vi.fn(),
  rpc: vi.fn(),
  from: vi.fn(),
  state: { current: { message: "" } as Record<string, unknown> },
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/editor/server", () => ({ editorContext: m.context }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  RedirectType: { replace: "replace" },
  redirect: vi.fn((url: string) => {
    throw Error(`redirect:${url}`);
  }),
}));
// The forms read their last server answer from useActionState: feed it.
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useActionState: () => [m.state.current, vi.fn(), false],
}));
import { revalidatePath } from "next/cache";
import { saveCatalogItem } from "../src/app/(interno)/cronograma/contenidos/actions";
import { saveAreaTask } from "../src/app/(interno)/mi-area/actions";
import { CatalogForm } from "../src/components/catalog/catalog-form";
import { TaskForm } from "../src/components/area/task-form";

const msgId = "00000000-0000-4000-8000-0000000000a1";
const meeting = "00000000-0000-4000-8000-0000000000b1";
const team = "00000000-0000-4000-8000-0000000000b2";
const taskId = "00000000-0000-4000-8000-0000000000c1";

beforeEach(() => {
  vi.resetAllMocks();
  m.state.current = { message: "" };
  m.context.mockResolvedValue({
    orgId: "org",
    client: { from: m.from, rpc: m.rpc },
  });
  m.access.mockResolvedValue({
    state: "approved",
    client: { rpc: m.rpc },
  });
});

// A first step that was stored must not be stored again by the retry.
function messageForm(id = "") {
  const f = new FormData();
  f.set("kind", "messages");
  f.set("title", "Mensaje QA");
  if (id) f.set("id", id);
  f.set("preacherPersonId", "00000000-0000-4000-8000-0000000000d1");
  return f;
}
const inserted = vi.fn();
const updated = vi.fn();
function messagesTable() {
  m.from.mockReturnValue({
    insert: (row: unknown) => {
      inserted(row);
      return {
        select: () => ({
          single: async () => ({ data: { id: msgId }, error: null }),
        }),
      };
    },
    update: (row: unknown) => {
      updated(row);
      const q: Record<string, unknown> = {};
      q.eq = () => q;
      q.select = () => q;
      q.maybeSingle = async () => ({ data: { id: msgId }, error: null });
      return q;
    },
  });
}
it("message saved but preacher failed: returns the id and does not hide the save", async () => {
  messagesTable();
  m.rpc.mockResolvedValue({ error: { message: "boom" } });
  const result = await saveCatalogItem({ message: "" }, messageForm());
  expect(result).toMatchObject({ savedId: msgId, message: /se guardó/ });
  expect(result.ok).toBeUndefined();
  expect(inserted).toHaveBeenCalledTimes(1);
});
it("the retry with that id updates the message instead of inserting", async () => {
  messagesTable();
  m.rpc.mockResolvedValue({ error: null });
  const result = await saveCatalogItem({ message: "" }, messageForm(msgId));
  expect(result.ok).toBe(true);
  expect(inserted).not.toHaveBeenCalled();
  expect(updated).toHaveBeenCalledTimes(1);
});
it("the catalog form sends the saved id on the next submit", () => {
  const props = { kind: "messages" as const, series: [], people: [] };
  expect(renderToStaticMarkup(createElement(CatalogForm, props))).toMatch(
    /name="id"[^>]*value=""/,
  );
  m.state.current = { message: "x", savedId: msgId };
  expect(renderToStaticMarkup(createElement(CatalogForm, props))).toContain(
    `value="${msgId}"`,
  );
});

function taskForm(task = "") {
  const f = new FormData();
  f.set("meeting", meeting);
  f.set("team", team);
  f.set("title", "Cargar letras");
  f.set("required", "on");
  f.set("due", "2029-11-10");
  if (task) f.set("task", task);
  return f;
}
it("task saved but due date failed: returns the task id", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "save_area_task"
      ? { data: taskId, error: null }
      : { data: null, error: { message: "boom" } },
  );
  const result = await saveAreaTask({ message: "" }, taskForm());
  expect(result).toMatchObject({ savedId: taskId });
  expect(result.message).toMatch(/no se crea otra tarea/);
});
it("task saved but due date failed: the area list is refreshed so the task shows", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "save_area_task"
      ? { data: taskId, error: null }
      : { data: null, error: { message: "boom" } },
  );
  vi.mocked(revalidatePath).mockClear();
  await saveAreaTask({ message: "" }, taskForm());
  expect(revalidatePath).toHaveBeenCalledWith("/mi-area");
});
it("the retry sends p_task so the task is updated, not duplicated", async () => {
  m.rpc.mockResolvedValue({ data: taskId, error: null });
  await expect(saveAreaTask({ message: "" }, taskForm(taskId))).rejects.toThrow(
    /redirect/,
  );
  expect(m.rpc).toHaveBeenCalledWith(
    "save_area_task",
    expect.objectContaining({ p_task: taskId }),
  );
});
it("the task form sends the saved id on the next submit", () => {
  const props = { meeting, team, candidates: [] };
  expect(renderToStaticMarkup(createElement(TaskForm, props))).not.toContain(
    'name="task"',
  );
  m.state.current = { message: "x", savedId: taskId };
  expect(renderToStaticMarkup(createElement(TaskForm, props))).toMatch(
    new RegExp(`name="task"[^>]*value="${taskId}"`),
  );
});
