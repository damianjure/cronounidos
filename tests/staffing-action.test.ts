import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  redirect: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
import {
  adjustPosition,
  configurePosition,
  justifyConflict,
  replaceBlockPerson,
  staffPosition,
} from "@/app/(interno)/cronograma/[id]/puestos/actions";
const meeting = "00000000-0000-4000-8000-000000000001",
  position = "00000000-0000-4000-8000-000000000002";
const back = `/cronograma/${meeting}/puestos`;
function form(values: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
}
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockResolvedValue({ data: null, error: null });
});
// Invalid input returns to the page with a readable code instead of throwing:
// a thrown message never reaches the browser in production.
it("returns to the page when the exception reason is too short once trimmed", async () => {
  await expect(
    justifyConflict(
      form({
        meetingId: meeting,
        fingerprint: "a".repeat(32),
        reason: "ok        ",
      }),
    ),
  ).resolves.toBeUndefined();
  expect(m.rpc).not.toHaveBeenCalled();
  expect(m.redirect).toHaveBeenCalledWith(`${back}?error=justificacion`);
});
it("returns to the page when a change is not confirmed", async () => {
  for (const action of [adjustPosition, replaceBlockPerson])
    await expect(
      action(form({ meetingId: meeting, version: "1" })),
    ).resolves.toBeUndefined();
  expect(m.rpc).not.toHaveBeenCalled();
  expect(m.redirect).toHaveBeenNthCalledWith(1, `${back}?error=confirmar`);
  expect(m.redirect).toHaveBeenNthCalledWith(2, `${back}?error=confirmar`);
});
it("returns to the page when position or assignment data is invalid", async () => {
  for (const action of [configurePosition, staffPosition])
    await expect(action(form({ meetingId: meeting }))).resolves.toBeUndefined();
  expect(m.rpc).not.toHaveBeenCalled();
  expect(m.redirect).toHaveBeenNthCalledWith(1, `${back}?error=datos`);
  expect(m.redirect).toHaveBeenNthCalledWith(2, `${back}?error=datos`);
});
it("falls back to the schedule when the meeting id itself is invalid", async () => {
  await configurePosition(form({ meetingId: "../x" }));
  expect(m.redirect).toHaveBeenCalledWith("/cronograma");
});
it("keeps mapping database errors to codes after a valid request", async () => {
  m.rpc.mockResolvedValue({
    data: null,
    error: { message: "Version conflict" },
  });
  await adjustPosition(
    form({
      meetingId: meeting,
      positionId: position,
      version: "1",
      priority: "required",
      operation: "priority",
      ack: "yes",
    }),
  );
  expect(m.rpc).toHaveBeenCalledWith("adjust_meeting_position", {
    p_position: position,
    p_version: 1,
    p_priority: "required",
    p_remove: false,
  });
  expect(m.redirect).toHaveBeenCalledWith(`${back}?error=conflicto`);
});
