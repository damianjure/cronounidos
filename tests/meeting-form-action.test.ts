import { it, expect, vi } from "vitest";
const m = vi.hoisted(() => ({ context: vi.fn() }));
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
  quickCreatePerson,
} from "../src/app/(interno)/cronograma/actions";
it("identifies timezone errors before accessing the database", async () => {
  const f = new FormData();
  for (const [k, v] of Object.entries({
    title: "Reunión ficticia",
    date: "2026-11-01",
    startLocalTime: "10:00",
    timezone: "INVALID",
  }))
    f.set(k, v);
  expect(await createMeeting({ message: "" }, f)).toMatchObject({
    fieldErrors: { timezone: expect.stringContaining("IANA") },
  });
  expect(m.context).not.toHaveBeenCalled();
});
// The overlap check must now be answered with a list; «no overlaps» is [].
type Rpc = (name: string, args?: unknown) => unknown;
const withOverlaps =
  (rpc: Rpc): Rpc =>
  (name, args) =>
    name === "meeting_time_overlaps"
      ? Promise.resolve({ data: [], error: null })
      : rpc(name, args);
function meetingForm(extra: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries({
    title: "Serie ficticia",
    date: "2029-11-04",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    ...extra,
  }))
    f.set(k, v);
  return f;
}
it("a weekly series creates every date through one transactional call", async () => {
  const rpc = vi.fn().mockResolvedValue({ data: ["a", "b", "c"], error: null });
  m.context.mockResolvedValue({
    orgId: "org",
    client: { rpc: withOverlaps(rpc) },
  });
  await createMeeting(
    { message: "" },
    meetingForm({ repeatUntil: "2029-11-18" }),
  );
  expect(rpc).toHaveBeenCalledWith("create_meeting_series", {
    p_org: "org",
    p_metadata: expect.objectContaining({
      date: "2029-11-04",
      title: "Serie ficticia",
    }),
    p_template: null,
    p_dates: ["2029-11-04", "2029-11-11", "2029-11-18"],
    p_copy_indications: true,
  });
});
it("«Empezar vacías» applies to every date of the series", async () => {
  const rpc = vi.fn().mockResolvedValue({ data: ["a", "b"], error: null });
  m.context.mockResolvedValue({
    orgId: "org",
    client: { rpc: withOverlaps(rpc) },
  });
  await createMeeting(
    { message: "" },
    meetingForm({
      repeatUntil: "2029-11-11",
      templateId: "00000000-0000-4000-8000-000000000001",
      indications: "empty",
    }),
  );
  expect(rpc).toHaveBeenCalledWith(
    "create_meeting_series",
    expect.objectContaining({ p_copy_indications: false }),
  );
});
it("an end date that yields one meeting is a field error, not a database call", async () => {
  const rpc = vi.fn();
  m.context.mockResolvedValue({
    orgId: "org",
    client: { rpc: withOverlaps(rpc) },
  });
  expect(
    await createMeeting(
      { message: "" },
      meetingForm({ repeatUntil: "2029-11-05" }),
    ),
  ).toMatchObject({
    fieldErrors: { repeatUntil: expect.stringContaining("al menos dos") },
  });
  expect(rpc).not.toHaveBeenCalled();
});

it("«Crear persona» valida el nombre y usa el alta del directorio", async () => {
  m.context.mockReset();
  const requestId = crypto.randomUUID();
  expect(
    await quickCreatePerson({
      requestId,
      firstName: "Ana",
      lastName: " ",
      teamId: null,
    }),
  ).toEqual({ ok: false, message: "Completá nombre y apellido." });
  expect(m.context).not.toHaveBeenCalled();
  const personId = crypto.randomUUID();
  const teamId = crypto.randomUUID();
  const rpc = vi.fn().mockResolvedValue({ data: personId, error: null });
  m.context.mockResolvedValue({ client: { rpc }, orgId: "org" });
  expect(
    await quickCreatePerson({
      requestId,
      firstName: "Rocío",
      lastName: "Ficticia",
      teamId,
    }),
  ).toEqual({ ok: true, personId, name: "Rocío Ficticia" });
  expect(rpc).toHaveBeenCalledWith("create_directory_person", {
    p_org: "org",
    p_request: requestId,
    p_data: {
      firstName: "Rocío",
      lastName: "Ficticia",
      active: true,
      // Same normalisation as the /personas create: empty contacts are null.
      email: null,
      phone: null,
      // Slice 8: birthday and note are optional and default to null.
      birthday: null,
      note: null,
      teams: [{ teamId, roleIds: [] }],
      access: null,
    },
  });
  // Without the create permission the RPC refuses: nothing is invented.
  rpc.mockResolvedValue({ data: null, error: { message: "Forbidden" } });
  expect(
    await quickCreatePerson({
      requestId: crypto.randomUUID(),
      firstName: "Rocío",
      lastName: "Ficticia",
      teamId: null,
    }),
  ).toMatchObject({ ok: false });
});

// V2 E13 · D5: the editor opens with «Borrador creado», and only after the create.
it("redirects to the new draft flagging the success, never on an error", async () => {
  const { redirect } = await import("next/navigation");
  vi.mocked(redirect).mockClear();
  const snapshot = {
    meetingId: "11111111-1111-4111-8111-111111111111",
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
  const rpc = vi.fn().mockResolvedValue({ data: snapshot, error: null });
  m.context.mockResolvedValue({
    orgId: "org",
    client: { rpc: withOverlaps(rpc) },
  });
  await createMeeting(
    { message: "" },
    meetingForm({ title: "Reunión ficticia" }),
  );
  expect(redirect).toHaveBeenCalledWith(
    "/cronograma/11111111-1111-4111-8111-111111111111?creada=1",
  );
  vi.mocked(redirect).mockClear();
  rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
  await createMeeting(
    { message: "" },
    meetingForm({ title: "Reunión ficticia" }),
  );
  expect(redirect).not.toHaveBeenCalled();
});

// V2 E13 · S6: the form no longer asks for a timezone; Buenos Aires is the default.
it("accepts a form without timezone and uses Buenos Aires", async () => {
  const rpc = vi
    .fn()
    .mockResolvedValue({ data: null, error: { message: "x" } });
  m.context.mockResolvedValue({
    orgId: "org",
    client: { rpc: withOverlaps(rpc) },
  });
  const f = meetingForm({});
  f.delete("timezone");
  await createMeeting({ message: "" }, f);
  expect(rpc).toHaveBeenCalledWith(
    "create_editor_meeting",
    expect.objectContaining({
      p_metadata: expect.objectContaining({
        timezone: "America/Argentina/Buenos_Aires",
      }),
    }),
  );
});

const baseId = "00000000-0000-4000-8000-0000000000b1";
it("a meeting from a base goes through create_meeting_from_base with that base", async () => {
  const snapshot = {
    meetingId: "00000000-0000-4000-8000-0000000000c1",
    version: 1,
    revisionId: null,
    publishedRevisionId: null,
    metadata: {
      title: "Domingo",
      date: "2029-11-04",
      startLocalTime: "10:00",
      timezone: "America/Argentina/Buenos_Aires",
      meetingTypeId: null,
      seriesId: null,
    },
    blocks: [],
    duplicate: false,
  };
  const rpc = vi
    .fn()
    .mockImplementation(async (name: string) =>
      name === "template_past_deadlines"
        ? { data: 0, error: null }
        : { data: snapshot, error: null },
    );
  m.context.mockResolvedValue({
    orgId: "org",
    client: { rpc: withOverlaps(rpc) },
  });
  await createMeeting({ message: "" }, meetingForm({ baseId }));
  expect(rpc).toHaveBeenCalledWith(
    "create_meeting_from_base",
    expect.objectContaining({ p_base: baseId, p_force: false }),
  );
});
it("a duplicate from the same base and date warns and creates nothing else", async () => {
  const existing = "00000000-0000-4000-8000-0000000000c2";
  const rpc = vi.fn().mockResolvedValue({
    data: { duplicate: true, meetingId: existing },
    error: null,
  });
  m.context.mockResolvedValue({
    orgId: "org",
    client: { rpc: withOverlaps(rpc) },
  });
  expect(
    await createMeeting({ message: "" }, meetingForm({ baseId })),
  ).toMatchObject({ fieldErrors: { duplicate: existing } });
  // «Crear otra reunión» insists.
  await createMeeting(
    { message: "" },
    meetingForm({ baseId, forceDuplicate: "yes" }),
  );
  expect(rpc).toHaveBeenLastCalledWith(
    "create_meeting_from_base",
    expect.objectContaining({ p_force: true }),
  );
});
it("a template deadline already past asks for another one before creating", async () => {
  const rpc = vi.fn().mockResolvedValue({ data: 2, error: null });
  m.context.mockResolvedValue({
    orgId: "org",
    client: { rpc: withOverlaps(rpc) },
  });
  expect(
    await createMeeting(
      { message: "" },
      meetingForm({ templateId: "00000000-0000-4000-8000-000000000001" }),
    ),
  ).toMatchObject({ fieldErrors: { pastDue: "pastDue" } });
  expect(rpc).not.toHaveBeenCalledWith(
    "create_editor_meeting",
    expect.anything(),
  );
});

it("«Nombre de la serie» finds or creates the series and sends its id", async () => {
  const seriesId = "00000000-0000-4000-8000-0000000000d1";
  const rpc = vi
    .fn()
    .mockImplementation(async (name: string) =>
      name === "find_or_create_series"
        ? { data: seriesId, error: null }
        : { data: null, error: { message: "stop" } },
    );
  m.context.mockResolvedValue({
    orgId: "org",
    client: { rpc: withOverlaps(rpc) },
  });
  await createMeeting(
    { message: "" },
    meetingForm({ seriesName: " Fe en acción " }),
  );
  expect(rpc).toHaveBeenCalledWith("find_or_create_series", {
    p_org: "org",
    p_name: "Fe en acción",
  });
  expect(rpc).toHaveBeenCalledWith(
    "create_editor_meeting",
    expect.objectContaining({
      p_metadata: expect.objectContaining({ seriesId }),
    }),
  );
});
it("an archived series name asks to reactivate it, without creating the meeting", async () => {
  const rpc = vi
    .fn()
    .mockResolvedValue({ data: null, error: { message: "Series archived" } });
  m.context.mockResolvedValue({
    orgId: "org",
    client: { rpc: withOverlaps(rpc) },
  });
  expect(
    await createMeeting({ message: "" }, meetingForm({ seriesName: "Vieja" })),
  ).toMatchObject({
    fieldErrors: { seriesName: expect.stringContaining("archivada") },
  });
  expect(rpc).toHaveBeenCalledTimes(1);
});
