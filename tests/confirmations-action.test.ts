import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  redirect: vi.fn(),
  update: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
import {
  respondAssignments,
  setAssignmentNote,
} from "@/lib/confirmation-actions";

const meeting = "10000000-0000-4000-8000-000000000001";
const person = "20000000-0000-4000-8000-000000000001";
const assignment = "30000000-0000-4000-8000-000000000001";
const notice = "40000000-0000-4000-8000-000000000001";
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
    user: { id: person },
    client: { rpc: m.rpc, from: m.update },
  });
  m.rpc.mockResolvedValue({ error: null });
});

it("conserva el origen al responder otra asignación y lo marca al responder la indicada", async () => {
  const other = "30000000-0000-4000-8000-000000000002";
  let read = false;
  const statuses: Record<string, string> = {
    [assignment]: "pending",
    [other]: "pending",
  };
  m.rpc.mockImplementation(async (_name, args) => {
    for (const row of args.p_expected) statuses[row.id] = args.p_status;
    return { error: null };
  });
  m.update.mockImplementation(() => ({
    update: () => {
      const filters: Record<string, unknown> = {};
      const result = () => {
        const matched =
          filters.id === notice &&
          filters.user_id === person &&
          filters.meeting_id === meeting &&
          (filters.assignment_id as string[]).includes(assignment) &&
          (filters.kind as string[]).includes("assigned");
        if (matched) read = true;
        return { error: null, data: matched ? [{ id: notice }] : [] };
      };
      const query = {
        eq: (key: string, value: unknown) => {
          filters[key] = value;
          return query;
        },
        in: (key: string, value: unknown) => {
          filters[key] = value;
          return query;
        },
        select: () => Promise.resolve(result()),
        then: (resolve: (value: ReturnType<typeof result>) => void) =>
          resolve(result()),
      };
      return query;
    },
  }));
  await run(
    form({
      volver: "respuestas",
      noticeId: notice,
      expected: JSON.stringify([
        { id: other, status: "pending", respondedAt: null },
      ]),
    }),
  );
  expect(statuses).toEqual({ [assignment]: "pending", [other]: "confirmed" });
  expect(read).toBe(false);
  const destination = m.redirect.mock.calls.at(-1)![0] as string;
  expect(destination).toBe(
    `/respuestas?tab=confirmar&meeting=${meeting}&ok=1&notice=${notice}`,
  );
  const carriedNotice = new URL(
    destination,
    "http://localhost",
  ).searchParams.get("notice")!;
  await run(form({ volver: "respuestas", noticeId: carriedNotice }));
  expect(statuses).toEqual({ [assignment]: "confirmed", [other]: "confirmed" });
  expect(read).toBe(true);
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/respuestas?tab=confirmar&meeting=${meeting}&ok=1`,
  );
});

it("marca solo la notificación propia coincidente después de responder", async () => {
  const filters: [string, unknown][] = [];
  const query = {
    eq: (key: string, value: unknown) => {
      filters.push([key, value]);
      return query;
    },
    in: (key: string, value: unknown) => {
      filters.push([key, value]);
      return query;
    },
    select: async () => ({ error: null, data: [{ id: notice }] }),
  };
  const update = vi.fn(() => query);
  m.update.mockReturnValue({ update });
  await run(form({ volver: "respuestas", noticeId: notice }));
  expect(m.rpc).toHaveBeenCalledOnce();
  expect(m.update).toHaveBeenCalledWith("assignment_notifications");
  expect(update).toHaveBeenCalledWith({ read_at: expect.any(String) });
  expect(filters).toEqual(
    expect.arrayContaining([
      ["id", notice],
      ["meeting_id", meeting],
      ["user_id", person],
      ["assignment_id", [assignment]],
      ["kind", ["assigned", "schedule_changed", "reminder_pending"]],
    ]),
  );
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/respuestas?tab=confirmar&meeting=${meeting}&ok=1`,
  );
});

it("no marca la notificación si falla la respuesta o el origen es inválido", async () => {
  m.rpc.mockResolvedValue({
    error: { code: "CU103", message: "Confirmation conflict" },
  });
  await run(form({ volver: "respuestas", noticeId: notice }));
  expect(m.update).not.toHaveBeenCalled();
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/respuestas?tab=confirmar&meeting=${meeting}&error=conflicto&notice=${notice}`,
  );
  m.rpc.mockResolvedValue({ error: null });
  await run(form({ volver: "respuestas", noticeId: "invalid" }));
  await run(form({ volver: "personas", noticeId: notice }));
  await run(
    form({ volver: "respuestas", noticeId: notice, status: "pending" }),
  );
  expect(m.update).not.toHaveBeenCalled();
});

it("conserva la respuesta guardada si falla marcar como leído", async () => {
  m.update.mockImplementation(() => {
    throw new Error("read failed");
  });
  await run(form({ volver: "respuestas", noticeId: notice }));
  expect(m.rpc).toHaveBeenCalledOnce();
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/respuestas?tab=confirmar&meeting=${meeting}&ok=1`,
  );
});

it("sin «volver» vuelve a Respuestas con la reunión", async () => {
  await run(form());
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/respuestas?tab=confirmar&meeting=${meeting}&ok=1`,
  );
});

it("conserva la vista «Todos» al guardar y al fallar", async () => {
  await run(form({ ver: "todos", volver: "personas" }));
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/cronograma/${meeting}/personas?ver=todos&ok=1&guardada=${person}#respuesta-${person}`,
  );
  m.rpc.mockResolvedValue({ error: { message: "boom" } });
  await run(form({ ver: "todos", volver: "personas" }));
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/cronograma/${meeting}/personas?ver=todos&error=guardar`,
  );
});

it("ignora cualquier otro valor del filtro y no cambia lo que se envía al RPC", async () => {
  await run(form({ ver: "//evil" }));
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/respuestas?tab=confirmar&meeting=${meeting}&ok=1`,
  );
  expect(m.rpc).toHaveBeenCalledWith("respond_assignments", {
    p_meeting: meeting,
    p_person: person,
    p_status: "confirmed",
    p_expected: [{ id: assignment, status: "pending", respondedAt: null }],
    p_reason: null,
  });
});

it("responder desde Inicio vuelve a Inicio marcando la reunión respondida; si falla, lo dice en Inicio", async () => {
  await run(form({ volver: "inicio" }));
  expect(m.redirect).toHaveBeenLastCalledWith(`/inicio?respondido=${meeting}`);
  m.rpc.mockResolvedValue({ error: { message: "boom" } });
  await run(form({ volver: "inicio" }));
  expect(m.redirect).toHaveBeenLastCalledWith("/inicio?fallo=guardar");
});
it("ignora cualquier otro valor de «volver»", async () => {
  await run(form({ volver: "//evil" }));
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/respuestas?tab=confirmar&meeting=${meeting}&ok=1`,
  );
});

it("answering from the meeting stays on that page; a failure goes where it can be read", async () => {
  m.redirect.mockClear();
  await run(form({ volver: "aqui" }));
  expect(m.redirect).not.toHaveBeenCalled();
  m.rpc.mockResolvedValue({ error: { message: "boom" } });
  await run(form({ volver: "aqui" }));
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/respuestas?tab=confirmar&meeting=${meeting}&error=guardar`,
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

it("«Aún no lo sé» llega a la base como «unsure», sin motivo", async () => {
  await run(form({ status: "unsure", reason: "no debería viajar" }));
  expect(m.rpc).toHaveBeenCalledWith("respond_assignments", {
    p_meeting: meeting,
    p_person: person,
    p_status: "unsure",
    p_expected: [{ id: assignment, status: "pending", respondedAt: null }],
    p_reason: null,
  });
  // Y un estado inventado sigue rechazado antes de llegar a la base.
  m.rpc.mockClear();
  await run(form({ status: "maybe" }));
  expect(m.rpc).not.toHaveBeenCalled();
});

const noteForm = (extra: Record<string, string> = {}) => {
  const data = new FormData();
  data.set("meetingId", meeting);
  data.set("assignmentId", assignment);
  data.set("note", "Llegá a las 9:30");
  for (const [key, value] of Object.entries(extra)) data.set(key, value);
  return data;
};
const runNote = (data: FormData) => setAssignmentNote(data).catch(() => {});

it("la nota se guarda recortada y vuelve a la reunión", async () => {
  await runNote(noteForm({ note: "  Llegá a las 9:30  " }));
  expect(m.rpc).toHaveBeenCalledWith("set_assignment_note", {
    p_assignment: assignment,
    p_note: "Llegá a las 9:30",
  });
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/respuestas?tab=confirmar&meeting=${meeting}&ok=nota`,
  );
});

it("una nota vacía la borra (null) y una de más de 300 caracteres no llega a la base", async () => {
  await runNote(noteForm({ note: "   " }));
  expect(m.rpc).toHaveBeenCalledWith("set_assignment_note", {
    p_assignment: assignment,
    p_note: null,
  });
  m.rpc.mockClear();
  await runNote(noteForm({ note: "a".repeat(301) }));
  expect(m.rpc).not.toHaveBeenCalled();
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/respuestas?tab=confirmar&meeting=${meeting}&error=nota`,
  );
});

it("si la base rechaza la nota (sin permiso o reunión cerrada) lo dice sin guardar", async () => {
  m.rpc.mockResolvedValue({ error: { code: "42501", message: "Forbidden" } });
  await runNote(noteForm());
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/respuestas?tab=confirmar&meeting=${meeting}&error=guardar`,
  );
  m.rpc.mockResolvedValue({
    error: { code: "CU002", message: "Meeting closed" },
  });
  await runNote(noteForm());
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/respuestas?tab=confirmar&meeting=${meeting}&error=cerrada`,
  );
});

it("la nota escrita desde Personas o desde el editor del equipo vuelve a esa pantalla", async () => {
  const team = "40000000-0000-4000-8000-000000000001";
  await runNote(noteForm({ note: "Traé el trípode", back: "personas" }));
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/cronograma/${meeting}/personas?ok=nota-asignacion`,
  );
  await runNote(
    noteForm({ note: "Traé el trípode", back: "equipo", teamId: team }),
  );
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/cronograma/${meeting}/equipos/${team}?ok=nota-asignacion`,
  );
  // Without a valid team id the editor destination is refused, not guessed.
  m.rpc.mockClear();
  await runNote(noteForm({ note: "x", back: "equipo", teamId: "nope" }));
  expect(m.rpc).not.toHaveBeenCalled();
  expect(m.redirect).toHaveBeenLastCalledWith("/respuestas?tab=confirmar");
});
