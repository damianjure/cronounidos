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
  duplicateMeeting,
  saveMeeting,
} from "../src/app/(interno)/cronograma/actions";
import {
  defaultCopyOptions,
  emptyBlock,
  type EditorSnapshot,
} from "../src/lib/editor/model";

const snapshot: EditorSnapshot = {
  meetingId: "11111111-1111-4111-8111-111111111111",
  version: 3,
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
  blocks: [emptyBlock("A")],
};

// Production builds replace messages thrown from Server Actions with a generic
// React error, so the readable message must travel as a return value.
it("returns the readable conflict message instead of throwing", async () => {
  const rpc = vi.fn().mockResolvedValue({
    data: null,
    error: { code: "P0001", message: "Version conflict" },
  });
  m.context.mockResolvedValue({ client: { rpc } });
  await expect(saveMeeting(snapshot)).resolves.toEqual({
    ok: false,
    message:
      "Otra persona modificó la reunión. Recargá antes de volver a guardar.",
  });
});

it("returns the generic readable message for timeouts", async () => {
  const rpc = vi.fn().mockResolvedValue({
    data: null,
    error: {
      code: "57014",
      message: "canceling statement due to statement timeout",
    },
  });
  m.context.mockResolvedValue({ client: { rpc } });
  await expect(saveMeeting(snapshot)).resolves.toEqual({
    ok: false,
    message:
      "No se pudo guardar. Se restauró el estado anterior; revisá los datos o intentá nuevamente.",
  });
});

it("keeps saving and publishing through the same RPCs", async () => {
  const saved = { ...snapshot, version: 4 };
  const rpc = vi.fn().mockResolvedValue({ data: saved, error: null });
  m.context.mockResolvedValue({ client: { rpc } });
  await expect(saveMeeting(snapshot)).resolves.toEqual({
    ok: true,
    snapshot: saved,
  });
  await saveMeeting(snapshot, true);
  const args = {
    p_meeting: snapshot.meetingId,
    p_expected_version: 3,
    p_metadata: snapshot.metadata,
    p_blocks: snapshot.blocks,
  };
  expect(rpc).toHaveBeenNthCalledWith(1, "save_editor_snapshot", args);
  expect(rpc).toHaveBeenNthCalledWith(2, "publish_editor_snapshot", args);
});

it("duplicateMeeting returns the readable message instead of throwing", async () => {
  const rpc = vi.fn().mockResolvedValue({
    data: null,
    error: { code: "P0001", message: "Forbidden" },
  });
  m.context.mockResolvedValue({ client: { rpc } });
  await expect(
    duplicateMeeting(
      snapshot.meetingId,
      snapshot.metadata,
      defaultCopyOptions,
      "99999999-9999-4999-8999-999999999999",
    ),
  ).resolves.toEqual({
    ok: false,
    message: "No tenés permisos suficientes para editar esta reunión.",
  });
});

const attempt = "99999999-9999-4999-8999-999999999999";
it("duplicateMeeting sends its attempt and returns the copy", async () => {
  const meetingId = "22222222-2222-4222-8222-222222222222";
  const rpc = vi.fn().mockResolvedValue({ data: { meetingId }, error: null });
  m.context.mockResolvedValue({ orgId: "org", client: { rpc } });
  await expect(
    duplicateMeeting(
      snapshot.meetingId,
      snapshot.metadata,
      defaultCopyOptions,
      attempt,
    ),
  ).resolves.toEqual({ ok: true, meetingId });
  expect(rpc).toHaveBeenCalledWith("copy_meeting_once", {
    p_org: "org",
    p_request: attempt,
    p_source: snapshot.meetingId,
    p_metadata: snapshot.metadata,
    p_options: defaultCopyOptions,
  });
});

it("save and duplicate return the access message when permission was lost", async () => {
  const message =
    "Necesitás el rol Producción o Admin para editar cronogramas.";
  m.context.mockRejectedValue(new Error(message));
  await expect(saveMeeting(snapshot)).resolves.toEqual({ ok: false, message });
  await expect(
    duplicateMeeting(
      snapshot.meetingId,
      snapshot.metadata,
      defaultCopyOptions,
      "99999999-9999-4999-8999-999999999999",
    ),
  ).resolves.toEqual({ ok: false, message });
});

// CRONO-5: the module promises values, never throws that reach the client as
// React's generic error.
it("CRONO-5: invalid input comes back as a message, not a ZodError", async () => {
  const rpc = vi.fn();
  m.context.mockResolvedValue({ client: { rpc } });
  await expect(
    saveMeeting({ ...snapshot, version: "x" } as unknown as EditorSnapshot),
  ).resolves.toEqual({
    ok: false,
    message: "Los datos de la reunión no son válidos. Recargá la página.",
  });
  expect(rpc).not.toHaveBeenCalled();
});

it("CRONO-5: an unreadable save answer is a message, not a thrown parse error", async () => {
  const rpc = vi.fn().mockResolvedValue({ data: { nope: true }, error: null });
  m.context.mockResolvedValue({ client: { rpc } });
  const result = await saveMeeting(snapshot);
  expect(result.ok).toBe(false);
  expect(result).toMatchObject({
    message: expect.stringContaining("No se pudo leer la respuesta"),
  });
});
