import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  context: vi.fn(),
  rpc: vi.fn(),
  redirect: vi.fn(),
}));
// Plan 4.3: las acciones del editor preguntan por la reunión (el ensayo de
// un equipo se edita con `can_edit_rehearsal`). Misma sesión en las pruebas.
vi.mock("@/lib/editor/server", () => ({
  editorContext: m.context,
  meetingEditorContext: m.context,
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
import { createMeeting } from "../src/app/(interno)/cronograma/actions";

// Plan 4.1: la reunión guarda qué equipos participan (set_meeting_teams), con
// la versión que devuelve el alta. Sin equipos elegidos no se escribe nada.
const created = "66666666-6666-4666-8666-666666666666";
const teamA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const teamB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const template = "33333333-3333-4333-8333-333333333333";
const snapshot = {
  meetingId: created,
  version: 1,
  revisionId: null,
  publishedRevisionId: null,
  metadata: {
    title: "Reunión ficticia",
    date: "2029-11-04",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  },
  blocks: [],
};
function reply(overrides: Record<string, unknown> = {}) {
  m.rpc.mockImplementation(async (name: string) =>
    name in overrides
      ? overrides[name]
      : name === "meeting_time_overlaps"
        ? { data: [], error: null }
        : name === "create_editor_meeting"
          ? { data: snapshot, error: null }
          : name === "create_meeting_from_base"
            ? { data: snapshot, error: null }
            : name === "set_meeting_teams"
              ? { data: 2, error: null }
              : { data: null, error: null },
  );
}
const call = (name: string) =>
  m.rpc.mock.calls.filter(([fn]) => fn === name).length;
const args = (name: string) =>
  m.rpc.mock.calls.find(([fn]) => fn === name)?.[1];
function form(extra: Record<string, string | string[]> = {}) {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    title: "Reunión ficticia",
    date: "2029-11-04",
    startLocalTime: "10:00",
    ...extra,
  }))
    for (const item of Array.isArray(value) ? value : [value])
      data.append(key, item);
  return data;
}
beforeEach(() => {
  vi.resetAllMocks();
  m.context.mockResolvedValue({ orgId: "org", client: { rpc: m.rpc } });
});

it("guarda los equipos elegidos con la versión de la reunión creada", async () => {
  reply();
  await createMeeting({ message: "" }, form({ teamIds: [teamA, teamB] }));
  // La forma exacta del RPC: reunión, versión que devolvió el alta y equipos.
  expect(args("set_meeting_teams")).toEqual({
    p_meeting: created,
    p_version: 1,
    p_teams: [teamA, teamB],
  });
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/cronograma/${created}?creada=1`,
  );
});

it("sin equipos elegidos no escribe equipos y crea igual", async () => {
  reply();
  await createMeeting({ message: "" }, form());
  expect(call("set_meeting_teams")).toBe(0);
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/cronograma/${created}?creada=1`,
  );
});

// La copia de la plantilla solo acepta la versión 1: guardar equipos antes
// subiría la versión y la copia fallaría con «Already prepared».
it("guarda los equipos después de copiar las tareas de la plantilla", async () => {
  reply({
    template_past_deadlines: { data: 0, error: null },
    copy_template_area_prep: { data: null, error: null },
  });
  await createMeeting(
    { message: "" },
    form({ teamIds: [teamA], templateId: template }),
  );
  const order = m.rpc.mock.calls.map(([fn]) => fn);
  expect(order.indexOf("copy_template_area_prep")).toBeGreaterThan(-1);
  expect(order.indexOf("copy_template_area_prep")).toBeLessThan(
    order.indexOf("set_meeting_teams"),
  );
});

it("una reunión desde una reunión habitual guarda sus equipos", async () => {
  reply();
  await createMeeting(
    { message: "" },
    form({
      baseId: "00000000-0000-4000-8000-0000000000b1",
      teamIds: [teamB],
    }),
  );
  expect(args("set_meeting_teams")).toEqual({
    p_meeting: created,
    p_version: 1,
    p_teams: [teamB],
  });
});

// Un equipo inválido se rechaza antes de crear: no deja una reunión a medias.
it("un equipo inválido no crea la reunión", async () => {
  reply();
  const result = await createMeeting(
    { message: "" },
    form({ teamIds: ["no-es-un-equipo"] }),
  );
  expect(result.fieldErrors).toHaveProperty("teamIds");
  expect(call("create_editor_meeting")).toBe(0);
  expect(call("set_meeting_teams")).toBe(0);
  expect(m.redirect).not.toHaveBeenCalled();
});

// Los equipos se guardan en una sola reunión: con serie no hay versión por
// reunión, así que se avisa en vez de perder la elección en silencio.
it("equipos con «Repetir cada semana» se rechazan antes de crear", async () => {
  reply();
  const result = await createMeeting(
    { message: "" },
    form({ teamIds: [teamA], repeatUntil: "2029-11-25" }),
  );
  expect(result.fieldErrors).toHaveProperty("teamIds");
  expect(call("create_meeting_series")).toBe(0);
  expect(call("create_editor_meeting")).toBe(0);
});

it("si falla el guardado de equipos, la reunión existe y el mensaje lo dice", async () => {
  reply({ set_meeting_teams: { data: null, error: { message: "boom" } } });
  const result = await createMeeting(
    { message: "" },
    form({ teamIds: [teamA] }),
  );
  expect(result.message).toMatch(/se creó/);
  expect(result.message).toMatch(/equipos/);
  expect(m.redirect).not.toHaveBeenCalled();
});

// A series is created without a usual meeting: say so instead of dropping the
// choice, and create nothing.
it("rejects a usual meeting combined with weekly repeat", async () => {
  reply();
  const result = await createMeeting(
    { message: "" },
    form({
      baseId: "00000000-0000-4000-8000-0000000000b1",
      repeatUntil: "2029-11-25",
    }),
  );
  expect(result.fieldErrors).toHaveProperty("baseId");
  expect(call("create_meeting_series")).toBe(0);
  expect(call("create_meeting_from_base")).toBe(0);
  expect(call("create_editor_meeting")).toBe(0);
  expect(m.redirect).not.toHaveBeenCalled();
});
