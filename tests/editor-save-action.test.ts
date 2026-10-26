import { it, expect, vi } from "vitest";
const m = vi.hoisted(() => ({ context: vi.fn() }));
vi.mock("@/lib/editor/server", () => ({ editorContext: m.context }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
import { saveMeeting } from "../src/app/(interno)/cronograma/actions";
import { emptyBlock, type EditorSnapshot } from "../src/lib/editor/model";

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
    message: "Otra persona modificó la reunión. Recargá antes de volver a guardar.",
  });
});

it("returns the generic readable message for timeouts", async () => {
  const rpc = vi.fn().mockResolvedValue({
    data: null,
    error: { code: "57014", message: "canceling statement due to statement timeout" },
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
  await expect(saveMeeting(snapshot)).resolves.toEqual({ ok: true, snapshot: saved });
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
