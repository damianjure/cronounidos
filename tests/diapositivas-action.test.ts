import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ context: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/editor/server", () => ({
  editorContext: vi.fn(),
  meetingEditorContext: m.context,
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
import { setMessageSlidesShared } from "../src/app/(interno)/cronograma/actions";

const MEETING = "50000000-0000-4000-8000-000000000001";
const BLOCK = "60000000-0000-4000-8000-000000000001";
beforeEach(() => {
  vi.resetAllMocks();
  m.context.mockResolvedValue({ client: { rpc: m.rpc } });
});

it("marks through the guarded function", async () => {
  m.rpc.mockResolvedValue({ data: null, error: null });
  expect(
    await setMessageSlidesShared({
      meetingId: MEETING,
      blockKey: BLOCK,
      shared: true,
    }),
  ).toEqual({ ok: true });
  expect(m.rpc).toHaveBeenCalledWith("set_message_slides_shared", {
    p_meeting: MEETING,
    p_block: BLOCK,
    p_shared: true,
  });
});

it("says why a refusal happened, by code", async () => {
  const input = { meetingId: MEETING, blockKey: BLOCK, shared: true };
  m.rpc.mockResolvedValue({ data: null, error: { code: "CU002" } });
  expect(await setMessageSlidesShared(input)).toMatchObject({
    ok: false,
    message: expect.stringContaining("cerrada"),
  });
  m.rpc.mockResolvedValue({ data: null, error: { code: "42501" } });
  expect(await setMessageSlidesShared(input)).toMatchObject({
    ok: false,
    message: expect.stringContaining("permiso"),
  });
  m.rpc.mockResolvedValue({ data: null, error: { code: "08006" } });
  expect(await setMessageSlidesShared(input)).toMatchObject({ ok: false });
});

it("refuses a malformed request without calling the database", async () => {
  expect(
    await setMessageSlidesShared({
      meetingId: "x",
      blockKey: BLOCK,
      shared: true,
    }),
  ).toMatchObject({ ok: false });
  expect(m.rpc).not.toHaveBeenCalled();
});
