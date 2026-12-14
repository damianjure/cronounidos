import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ context: vi.fn(), rpc: vi.fn() }));
// Plan 4.3: las acciones del editor preguntan por la reunión (el ensayo de
// un equipo se edita con `can_edit_rehearsal`). Misma sesión en las pruebas.
vi.mock("@/lib/editor/server", () => ({
  editorContext: m.context,
  meetingEditorContext: m.context,
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
import {
  createMeeting,
  duplicateMeeting,
  readEditorSnapshot,
  returnReview,
  submitForReview,
} from "../src/app/(interno)/cronograma/actions";

const template = "33333333-3333-4333-8333-333333333333";
const call = (name: string) =>
  m.rpc.mock.calls.filter(([fn]) => fn === name).length;
function reply(overrides: Record<string, unknown>) {
  m.rpc.mockImplementation(async (fn: string) =>
    fn in overrides ? overrides[fn] : { data: null, error: null },
  );
}
function form(extra: Record<string, string> = {}) {
  const f = new FormData();
  f.set("title", "Reunión");
  f.set("date", "2029-11-04");
  f.set("startLocalTime", "10:00");
  for (const [k, v] of Object.entries(extra)) f.set(k, v);
  return f;
}
beforeEach(() => {
  m.rpc.mockReset();
  m.context.mockResolvedValue({ orgId: "org", client: { rpc: m.rpc } });
});

// Failed reads are not «nothing found»: nothing is created.
it("a failed overlap check asks to retry and creates nothing", async () => {
  reply({ meeting_time_overlaps: { data: null, error: { message: "boom" } } });
  const result = await createMeeting({ message: "" }, form());
  expect(result.message).toMatch(/Reintentá/);
  expect(call("create_meeting_whole")).toBe(0);
});
it("a failed template-deadline check asks to retry and creates nothing", async () => {
  reply({
    template_past_deadlines: { data: null, error: { message: "boom" } },
  });
  const result = await createMeeting(
    { message: "" },
    form({ templateId: template }),
  );
  expect(result.message).toMatch(/plazos/);
  expect(call("create_meeting_whole")).toBe(0);
});

// A bounced form never leaves a new series behind.
it("an overlap warning does not create the typed series", async () => {
  reply({
    meeting_time_overlaps: {
      data: [{ title: "Otra", starts_at: "10:00:00", kind: "identical" }],
      error: null,
    },
  });
  const result = await createMeeting(
    { message: "" },
    form({ seriesName: "Serie nueva" }),
  );
  expect(result.fieldErrors).toHaveProperty("overlap");
  expect(call("find_or_create_series")).toBe(0);
});
it("a weekly series carries the typed series into its own transaction", async () => {
  reply({});
  await createMeeting(
    { message: "" },
    form({ seriesName: "Serie nueva", repeatUntil: "2029-11-25" }),
  );
  expect(call("find_or_create_series")).toBe(0);
  expect(
    m.rpc.mock.calls.find(([fn]) => fn === "create_meeting_series_once")?.[1],
  ).toMatchObject({ p_series_name: "Serie nueva" });
});
it("an archived series still reports its field error", async () => {
  reply({
    create_meeting_series_once: {
      data: null,
      error: { code: "P0001", message: "Series archived" },
    },
  });
  const result = await createMeeting(
    { message: "" },
    form({ seriesName: "x", repeatUntil: "2029-11-25" }),
  );
  expect(result.fieldErrors).toHaveProperty("seriesName");
});

// CRONO-5: an unreadable answer is a value, never a throw. Where the write may
// have happened the message says so; retrying the same attempt never duplicates.
const id = "55555555-5555-4555-8555-555555555555";
it("create: an unreadable answer does not claim either way", async () => {
  reply({
    meeting_time_overlaps: { data: [], error: null },
    create_meeting_whole: { data: { nope: 1 }, error: null },
  });
  const result = await createMeeting({ message: "" }, form());
  expect(result.message).toMatch(/No sabemos si la reunión se creó/);
});
it("duplicate: invalid input and unreadable answers are values", async () => {
  await expect(
    duplicateMeeting("not-a-uuid", {} as never, {} as never, id),
  ).resolves.toMatchObject({ ok: false });
  const metadata = {
    title: "Copia",
    date: "2029-11-11",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  };
  reply({ copy_meeting_once: { data: { nope: 1 }, error: null } });
  const result = await duplicateMeeting(id, metadata, {} as never, id);
  expect(result).toMatchObject({ ok: false });
});
it("read snapshot: an unreadable answer is a value", async () => {
  reply({ get_editor_snapshot: { data: { nope: 1 }, error: null } });
  await expect(readEditorSnapshot(id)).resolves.toMatchObject({ ok: false });
});
it("review actions: bad input and unreadable answers are values", async () => {
  await expect(submitForReview("x", 1)).resolves.toMatchObject({ ok: false });
  await expect(submitForReview(id, 0)).resolves.toMatchObject({ ok: false });
  await expect(returnReview("x", "motivo")).resolves.toMatchObject({
    ok: false,
  });
  reply({ get_meeting_review: { data: "???", error: null } });
  await expect(submitForReview(id, 1)).resolves.toMatchObject({ ok: false });
});

// Role test of «Nueva reunión» (09, faults 5 and 6).
const other = {
  id: "66666666-6666-4666-8666-666666666666",
  title: "Otra",
  starts_at: "10:00:00",
  kind: "identical",
};
it("warns about a past date and creates nothing until confirmed", async () => {
  reply({ meeting_time_overlaps: { data: [], error: null } });
  const result = await createMeeting(
    { message: "" },
    form({ date: "2020-01-05" }),
  );
  expect(result.message).toBe(
    "Esa fecha ya pasó. Marcá «Crear igual» para continuar.",
  );
  expect(result.fieldErrors).toEqual({ overlap: "overlap" });
  expect(call("create_meeting_whole")).toBe(0);
  await createMeeting(
    { message: "" },
    form({ date: "2020-01-05", ack: "yes" }),
  );
  expect(call("create_meeting_whole")).toBe(1);
});
it("also warns about a past date for a weekly series", async () => {
  reply({});
  const result = await createMeeting(
    { message: "" },
    form({ date: "2020-01-05", repeatUntil: "2020-01-19" }),
  );
  expect(result.message).toMatch(/Esa fecha ya pasó/);
  expect(call("create_meeting_series_once")).toBe(0);
});
it("the same-start warning links to that meeting", async () => {
  reply({ meeting_time_overlaps: { data: [other], error: null } });
  const result = await createMeeting({ message: "" }, form());
  expect(result.message).toBe(
    "Ya hay una reunión a esa hora: «Otra» (10:00). Marcá «Crear igual» para continuar.",
  );
  expect(result.fieldErrors).toEqual({ overlap: "overlap", see: other.id });
});

// A second meeting of a usual meeting on one day asks first, also when it is
// copied or repeated weekly.
const usual = "55555555-5555-4555-8555-555555555555";
const existing = "66666666-6666-4666-8666-666666666666";
function meetings(found: unknown) {
  const query: Record<string, unknown> = {};
  for (const name of ["select", "eq", "neq", "in", "order"])
    query[name] = () => query;
  query.limit = async () => found;
  query.maybeSingle = async () => ({
    data: {
      meeting_type_id: null,
      series_id: null,
      timezone: "America/Argentina/Buenos_Aires",
      base_id: usual,
    },
    error: null,
  });
  m.context.mockResolvedValue({
    orgId: "org",
    client: { rpc: m.rpc, from: () => query },
  });
}
const there = { data: [{ id: existing, date: "2029-11-04" }], error: null };
const copy = { copySource: template };
const weekly = { baseId: usual, repeatUntil: "2029-11-25" };

it.each([
  ["a copy", copy, "copy_meeting_once"],
  ["a weekly series", weekly, "create_meeting_series_once"],
])(
  "%s on a taken day asks first and creates nothing",
  async (_name, extra, rpc) => {
    reply({ meeting_time_overlaps: { data: [], error: null } });
    meetings(there);
    const result = await createMeeting({ message: "" }, form(extra));
    expect(result.fieldErrors).toEqual({ duplicate: existing });
    expect(result.message).toMatch(/duplicado/);
    expect(call(rpc)).toBe(0);
  },
);
it.each([
  ["a copy", copy, "copy_meeting_once"],
  ["a weekly series", weekly, "create_meeting_series_once"],
])("«Crear otra reunión» goes ahead with %s", async (_name, extra, rpc) => {
  reply({});
  meetings(there);
  await createMeeting(
    { message: "" },
    form({ ...extra, forceDuplicate: "yes" }),
  );
  expect(call(rpc)).toBe(1);
  expect(call("meeting_time_overlaps")).toBe(0);
});
it("a failed duplicate check creates nothing", async () => {
  reply({ meeting_time_overlaps: { data: [], error: null } });
  meetings({ data: null, error: { message: "boom" } });
  const result = await createMeeting({ message: "" }, form(copy));
  expect(result.message).toMatch(/Reintentá/);
  expect(call("copy_meeting_once")).toBe(0);
});

// A lost answer: the retry finds its own meeting there and must not be stopped.
it.each([
  ["a copy", copy, "copy_meeting_once"],
  ["a weekly series", weekly, "create_meeting_series_once"],
])("the retry of %s is not stopped by itself", async (_name, extra, rpc) => {
  reply({
    meeting_time_overlaps: { data: [other], error: null },
    meeting_create_done: { data: true, error: null },
    [rpc]: { data: null, error: { message: "fetch failed" } },
  });
  meetings(there);
  const result = await createMeeting(
    { message: "" },
    form({ ...extra, requestId: id }),
  );
  expect(m.rpc).toHaveBeenCalledWith(
    rpc,
    expect.objectContaining({ p_request: id }),
  );
  expect(result.fieldErrors).toEqual({ retry: "unconfirmed" });
});
