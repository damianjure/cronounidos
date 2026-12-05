import { beforeEach, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  redirect: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  redirect: m.redirect,
  RedirectType: { replace: "replace" },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
import { saveAreaTask } from "../src/app/(interno)/mi-area/actions";
import { TaskForm } from "@/components/area/task-form";

const meeting = "11111111-1111-4111-8111-111111111111";
const team = "22222222-2222-4222-8222-222222222222";
const person = "33333333-3333-4333-8333-333333333333";
const form = (over: Record<string, string> = {}) => {
  const f = new FormData();
  for (const [k, v] of Object.entries({
    meeting,
    team,
    title: "Cargar las letras",
    note: "",
    required: "on",
    responsible: "",
    ...over,
  }))
    f.set(k, v);
  return f;
};
beforeEach(() => {
  vi.resetAllMocks();
  m.rpc.mockResolvedValue({ error: null });
  m.access.mockResolvedValue({ state: "approved", client: { rpc: m.rpc } });
});

// Acta L1566: a failed action sent the person to a generic error and the text
// they had written was gone. It now answers with the form's own state.
it("answers a rejected task with its message and no redirect, so the form keeps what was typed", async () => {
  const empty = await saveAreaTask({ message: "" }, form({ title: "  " }));
  expect(empty.message).toMatch(/Revisá/);
  expect(empty.fieldErrors?.title).toBeDefined();
  m.rpc.mockResolvedValue({ error: { message: "Forbidden" } });
  const refused = await saveAreaTask({ message: "" }, form());
  expect(refused.message).toMatch(/No se pudo guardar la tarea/);
  expect(m.redirect).not.toHaveBeenCalled();
});

it("saves the one who closes as assigned and then goes back to the area", async () => {
  await saveAreaTask({ message: "" }, form({ responsible: person }));
  expect(m.rpc).toHaveBeenCalledWith(
    "save_area_task",
    expect.objectContaining({ p_assignees: [person], p_responsible: person }),
  );
  // Replaced, so saving adds no «Atrás» step.
  expect(m.redirect).toHaveBeenCalledWith(
    expect.stringContaining("ok=tarea"),
    "replace",
  );
});

it("explains before sending that the one who closes is also assigned", () => {
  const html = renderToStaticMarkup(
    h(TaskForm, {
      meeting,
      team,
      candidates: [{ personId: person, name: "Ana Ficticia" }],
    }),
  );
  expect(html).toContain("Quien cierra queda asignada a la tarea");
  expect(html).toContain("Ej.: Cargar las letras");
});

// R-16: a deadline that already passed makes the task be born «Vencida».
it("R-16: warns before saving when the deadline already passed", async () => {
  const { pastDueWarning } = await import("@/lib/area-prep");
  const now = new Date("2026-11-13T15:00:00Z");
  expect(pastDueWarning("2026-11-12", now)).toMatch(/Vencida/);
  expect(pastDueWarning("2026-11-13", now)).toBeNull();
  expect(pastDueWarning("2026-11-20", now)).toBeNull();
  expect(pastDueWarning("", now)).toBeNull();
  const html = renderToStaticMarkup(
    h(TaskForm, {
      meeting,
      team,
      candidates: [],
      task: {
        id: "44444444-4444-4444-8444-444444444444",
        title: "Armar proyección",
        note: null,
        required: true,
        done: false,
        doneAt: null,
        doneByProduction: false,
        canClose: true,
        dueDate: "2020-01-01",
        overdue: true,
        needsResponsible: false,
        canSayCantDo: false,
        offer: null,
        assignees: [],
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any,
    }),
  );
  expect(html).toContain("ya pasó");
  const future = renderToStaticMarkup(
    h(TaskForm, { meeting, team, candidates: [] }),
  );
  expect(future).not.toContain("ya pasó");
});
