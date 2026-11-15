import { expect, it, vi } from "vitest";
import { runLiveAction, NOT_SENT_MESSAGE } from "../src/lib/live/run-action";

function deps(
  call: () => Promise<{ ok: true } | { ok: false; message: string }>,
) {
  return {
    setMessage: vi.fn(),
    refresh: vi.fn().mockResolvedValue(undefined),
    call: vi.fn(call),
  };
}

// VIVO-8/12: a red banner must clear when the next action starts, a server
// rejection must be shown, a cut connection must say «no se envió» (and never
// queue the action), and the screen re-syncs after every attempt.
it("clears the old message, then re-syncs after a success", async () => {
  const d = deps(async () => ({ ok: true }));
  const result = await runLiveAction(d);
  expect(result).toEqual({ ok: true });
  expect(d.setMessage.mock.calls).toEqual([[""]]);
  expect(d.refresh).toHaveBeenCalledOnce();
});

it("shows the server's message when it rejects, and re-syncs", async () => {
  const d = deps(async () => ({ ok: false, message: "Sin permiso" }));
  const result = await runLiveAction(d);
  expect(result).toEqual({ ok: false, message: "Sin permiso" });
  expect(d.setMessage.mock.calls).toEqual([[""], ["Sin permiso"]]);
  expect(d.refresh).toHaveBeenCalledOnce();
});

it("says it was not sent when the call throws, does not retry, and re-syncs", async () => {
  const d = deps(async () => {
    throw new Error("Load failed");
  });
  const result = await runLiveAction(d);
  expect(result).toBeNull();
  expect(d.call).toHaveBeenCalledOnce();
  expect(d.setMessage).toHaveBeenLastCalledWith(NOT_SENT_MESSAGE);
  expect(NOT_SENT_MESSAGE).toMatch(/no se envi/i);
  expect(d.refresh).toHaveBeenCalledOnce();
});

it("still re-syncs and reports the failure when refresh itself throws", async () => {
  const d = deps(async () => ({ ok: false, message: "X" }));
  d.refresh.mockRejectedValue(new Error("down"));
  await expect(runLiveAction(d)).resolves.toEqual({ ok: false, message: "X" });
});
