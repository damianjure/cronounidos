import { expect, it, vi } from "vitest";
import { runReviewCall } from "../src/lib/editor/review";

it("libera el panel y devuelve un mensaje si la acción rechaza", async () => {
  const setWorking = vi.fn();
  const result = await runReviewCall(setWorking, () =>
    Promise.reject(new Error("red")),
  );
  expect(result.ok).toBe(false);
  expect("message" in result && result.message).toMatch(/conexión/);
  expect(setWorking.mock.calls).toEqual([[true], [false]]);
});

it("devuelve el resultado normal y libera el panel", async () => {
  const setWorking = vi.fn();
  const result = await runReviewCall(setWorking, async () => ({ ok: true }));
  expect(result).toEqual({ ok: true });
  expect(setWorking.mock.calls).toEqual([[true], [false]]);
});
