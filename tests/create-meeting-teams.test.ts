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
function reply(overrides: Record<string, unknown> = {}) {
  m.rpc.mockImplementation(async (name: string) =>
    name in overrides
      ? overrides[name]
      : name === "meeting_time_overlaps"
        ? { data: [], error: null }
        : name === "create_meeting_whole"
          ? { data: { duplicate: false, meetingId: created }, error: null }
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

/** Every write of a single meeting happens inside this one call. */
const writes = () =>
  m.rpc.mock.calls
    .map(([fn]) => fn)
    .filter((fn) =>
      [
        "create_editor_meeting",
        "create_meeting_from_base",
        "copy_template_area_prep",
        "set_meeting_teams",
        "find_or_create_series",
        "create_meeting_whole",
      ].includes(fn),
    );

it("manda los equipos elegidos en el mismo alta", async () => {
  reply();
  await createMeeting({ message: "" }, form({ teamIds: [teamA, teamB] }));
  expect(args("create_meeting_whole")).toMatchObject({
    p_org: "org",
    p_base: null,
    p_teams: [teamA, teamB],
  });
  expect(writes()).toEqual(["create_meeting_whole"]);
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/cronograma/${created}?creada=1`,
  );
});

it("sin equipos elegidos manda la lista vacía y crea igual", async () => {
  reply();
  await createMeeting({ message: "" }, form());
  expect(args("create_meeting_whole")).toMatchObject({ p_teams: [] });
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/cronograma/${created}?creada=1`,
  );
});

// Plantilla, tareas y equipos van juntos: el orden lo resuelve la base.
it("con plantilla, las tareas y los equipos van en el mismo alta", async () => {
  reply({ template_past_deadlines: { data: 0, error: null } });
  await createMeeting(
    { message: "" },
    form({ teamIds: [teamA], templateId: template, indications: "empty" }),
  );
  expect(args("create_meeting_whole")).toMatchObject({
    p_template: template,
    p_teams: [teamA],
    p_copy_indications: false,
    p_past_due: null,
  });
  expect(writes()).toEqual(["create_meeting_whole"]);
});

it("una reunión desde una reunión habitual manda su base y sus equipos", async () => {
  reply();
  await createMeeting(
    { message: "" },
    form({
      baseId: "00000000-0000-4000-8000-0000000000b1",
      teamIds: [teamB],
    }),
  );
  expect(args("create_meeting_whole")).toMatchObject({
    p_base: "00000000-0000-4000-8000-0000000000b1",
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
  expect(call("create_meeting_whole")).toBe(0);
  expect(m.redirect).not.toHaveBeenCalled();
});

// Tanda 4: the series accepts teams and a usual meeting.
it("equipos con «Repetir cada semana» van en la llamada de la serie", async () => {
  reply();
  await createMeeting(
    { message: "" },
    form({ teamIds: [teamA], repeatUntil: "2029-11-25" }),
  );
  expect(args("create_usual_meeting_series")).toMatchObject({
    p_base: null,
    p_teams: [teamA],
  });
  expect(call("create_meeting_series")).toBe(0);
  expect(call("set_meeting_teams")).toBe(0);
});

it("si falla un paso no queda nada y el formulario lo dice", async () => {
  reply({
    create_meeting_whole: {
      data: null,
      error: { code: "P0001", message: "boom" },
    },
  });
  const result = await createMeeting(
    { message: "" },
    form({ teamIds: [teamA] }),
  );
  expect(result).toMatchObject({
    message: "No se guardó nada. Lo que elegiste sigue acá.",
    fieldErrors: { retry: "notCreated" },
  });
  expect(m.redirect).not.toHaveBeenCalled();
});

// Sin respuesta de la base no se sabe si se escribió: no se puede negar.
it.each([
  { data: null, error: { code: "", message: "fetch failed" }, status: 0 },
  { data: null, error: { code: "EPIPE", message: "broken pipe" }, status: 0 },
  { data: null, error: { message: "<html>502</html>" }, status: 502 },
  { data: { nope: 1 }, error: null },
])("respuesta perdida o ilegible: dice que no lo sabe (%#)", async (answer) => {
  reply({ create_meeting_whole: answer });
  const result = await createMeeting({ message: "" }, form());
  expect(result.message).toBe(
    "No sabemos si la reunión se creó. Reintentar no la duplica.",
  );
  expect(result.fieldErrors).toMatchObject({ retry: "unconfirmed" });
  expect(m.redirect).not.toHaveBeenCalled();
});

it("un error que la base explica muestra su texto", async () => {
  reply({
    create_meeting_whole: {
      data: null,
      error: { code: "P0001", message: "Forbidden" },
    },
  });
  expect(await createMeeting({ message: "" }, form())).toMatchObject({
    message: "No tenés permisos suficientes para editar esta reunión.",
    fieldErrors: { retry: "notCreated" },
  });
});

it("una fecha límite rechazada vuelve a mostrar las opciones de plazo", async () => {
  reply({
    template_past_deadlines: { data: 1, error: null },
    create_meeting_whole: {
      data: null,
      error: { code: "P0001", message: "Invalid deadline" },
    },
  });
  const result = await createMeeting(
    { message: "" },
    form({
      templateId: template,
      pastDue: "date",
      pastDueDate: "2020-01-01",
    }),
  );
  expect(result.message).toBe("La nueva fecha límite no puede haber pasado.");
  expect(result.fieldErrors).toMatchObject({ pastDue: "pastDue" });
});

const request = "99999999-9999-4999-8999-999999999999";
it("manda el identificador del intento del formulario", async () => {
  reply();
  await createMeeting({ message: "" }, form({ requestId: request }));
  expect(args("create_meeting_whole")).toMatchObject({ p_request: request });
});

// La reunión que creó el intento perdido aparece como cruce de hora.
it("reintentar un intento ya creado no pide «Crear igual»", async () => {
  const clash = {
    data: [
      { id: created, title: "Otra", starts_at: "10:00", kind: "identical" },
    ],
    error: null,
  };
  reply({
    meeting_time_overlaps: clash,
    meeting_create_done: { data: true, error: null },
  });
  await createMeeting({ message: "" }, form({ requestId: request }));
  expect(args("meeting_create_done")).toEqual({
    p_org: "org",
    p_request: request,
  });
  expect(m.redirect).toHaveBeenLastCalledWith(
    `/cronograma/${created}?creada=1`,
  );
});

it("un cruce con otra reunión se sigue avisando", async () => {
  reply({
    meeting_time_overlaps: {
      data: [
        { id: created, title: "Otra", starts_at: "10:00", kind: "identical" },
      ],
      error: null,
    },
    meeting_create_done: { data: false, error: null },
  });
  const result = await createMeeting(
    { message: "" },
    form({ requestId: request }),
  );
  expect(result.fieldErrors).toHaveProperty("overlap");
  expect(call("create_meeting_whole")).toBe(0);
});

it("«Crear otra» confirma la habitual sin saltear el aviso de horario", async () => {
  reply();
  await createMeeting({ message: "" }, form({ sameDayOk: "yes" }));
  expect(args("create_meeting_whole")).toMatchObject({ p_force: true });
  expect(call("meeting_time_overlaps")).toBe(1);
});

it("sin responder esa pregunta, la habitual duplicada sigue preguntando", async () => {
  reply();
  await createMeeting({ message: "" }, form());
  expect(args("create_meeting_whole")).toMatchObject({ p_force: false });
});
