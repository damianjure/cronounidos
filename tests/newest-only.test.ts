import { expect, it } from "vitest";
import { newestOnly } from "@/lib/live/newest-only";

it("solo la lectura más reciente sigue vigente (VIVO-6)", () => {
  const reads = newestOnly();
  const old = reads.start();
  expect(old()).toBe(true);
  const recent = reads.start();
  expect(old()).toBe(false);
  expect(recent()).toBe(true);
});
