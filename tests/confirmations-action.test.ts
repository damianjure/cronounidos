import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  redirect: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
import { respondAssignments } from "@/app/(interno)/confirmaciones/actions";

const meeting = "10000000-0000-4000-8000-000000000001";
const person = "20000000-0000-4000-8000-000000000001";
const assignment = "30000000-0000-4000-8000-000000000001";
function form(extra: Record<string, string> = {}) {
  const data = new FormData();
  data.set("meetingId", meeting);
  data.set("personId", person);
  data.set("status", "confirmed");
  data.set(
    "expected",
    JSON.stringify([{ id: assignment, status: "pending", respondedAt: null }]),
  );
  for (const [key, value] of Object.entries(extra)) data.set(key, value);
  return data;
}

// Next's redirect() never returns; mirror that so an error redirect stops the action.
const run = (data: FormData) => respondAssignments(data).catch(() => {});
beforeEach(() => {
  vi.resetAllMocks();
  m.redirect.mockImplementation(() => {
    throw new Error("NEXT_REDIRECT");
  });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockResolvedValue({ error: null });
});

it("sin filtro explícito vuelve a la reunión como antes", async () => {
  await run(form());
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/confirmaciones?meeting=${meeting}&ok=1&guardada=${person}#respuesta-${person}`,
  );
});

it("conserva la vista «Todos» al guardar y al fallar", async () => {
  await run(form({ ver: "todos" }));
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/confirmaciones?meeting=${meeting}&ver=todos&ok=1&guardada=${person}#respuesta-${person}`,
  );
  m.rpc.mockResolvedValue({ error: { message: "boom" } });
  await run(form({ ver: "todos" }));
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/confirmaciones?meeting=${meeting}&ver=todos&error=guardar`,
  );
});

it("ignora cualquier otro valor del filtro y no cambia lo que se envía al RPC", async () => {
  await run(form({ ver: "//evil" }));
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/confirmaciones?meeting=${meeting}&ok=1&guardada=${person}#respuesta-${person}`,
  );
  expect(m.rpc).toHaveBeenCalledWith("respond_assignments", {
    p_meeting: meeting,
    p_person: person,
    p_status: "confirmed",
    p_expected: [{ id: assignment, status: "pending", respondedAt: null }],
    p_reason: null,
  });
});

it("responder desde Inicio vuelve a Inicio; si falla, muestra el error en Confirmaciones", async () => {
  await run(form({ volver: "inicio" }));
  expect(m.redirect).toHaveBeenLastCalledWith("/inicio");
  m.rpc.mockResolvedValue({ error: { message: "boom" } });
  await run(form({ volver: "inicio" }));
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/confirmaciones?meeting=${meeting}&error=guardar`,
  );
});
it("ignora cualquier otro valor de «volver»", async () => {
  await run(form({ volver: "//evil" }));
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/confirmaciones?meeting=${meeting}&ok=1&guardada=${person}#respuesta-${person}`,
  );
});

it("responder desde Respuestas vuelve a la pestaña Confirmar, en éxito y en error", async () => {
  await run(form({ volver: "respuestas" }));
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/respuestas?tab=confirmar&meeting=${meeting}&ok=1`,
  );
  m.rpc.mockResolvedValue({ error: { message: "boom" } });
  await run(form({ volver: "respuestas" }));
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/respuestas?tab=confirmar&meeting=${meeting}&error=guardar`,
  );
  // Declining without a reason is allowed and sends no reason.
  m.rpc.mockClear();
  m.rpc.mockResolvedValue({ error: null });
  await run(form({ volver: "respuestas", status: "unavailable" }));
  expect(m.rpc).toHaveBeenCalledWith(
    "respond_assignments",
    expect.objectContaining({ p_status: "unavailable", p_reason: undefined }),
  );
  // Too long: refused before touching the database.
  m.rpc.mockClear();
  await run(
    form({
      volver: "respuestas",
      status: "unavailable",
      reason: "x".repeat(301),
    }),
  );
  expect(m.rpc).not.toHaveBeenCalled();
  expect(m.redirect).toHaveBeenLastCalledWith(
    "/respuestas?tab=confirmar&error=motivo",
  );
});
