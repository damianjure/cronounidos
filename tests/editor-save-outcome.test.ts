import { expect, it } from "vitest";
import {
  UNREADABLE_SAVE_ANSWER,
  trackSaveOutcome,
} from "@/lib/editor/save-outcome";
import type { EditorSnapshot } from "@/lib/editor/model";

// V08: «could not tell whether it was saved» is not the same as «not saved».
const sent = { version: 3 } as EditorSnapshot;
const stored = (version: number) => async () => ({
  ok: true as const,
  snapshot: { version } as EditorSnapshot,
});
const rejected = (message: string) => async () => ({
  ok: false as const,
  message,
});
const cut = async () => {
  throw new TypeError("Failed to fetch");
};
const track = (
  send: () => ReturnType<ReturnType<typeof rejected>>,
  read = stored(3),
) => trackSaveOutcome({ sent, send, read });

it("a rejection answered by the server is a confirmed failure", async () => {
  const outcome = track(rejected("Dato inválido."));
  await outcome.send();
  expect(outcome.unconfirmed()).toBe(false);
});

it("an unreadable answer leaves the save unconfirmed", async () => {
  const outcome = track(rejected(UNREADABLE_SAVE_ANSWER));
  await outcome.send();
  expect(outcome.unconfirmed()).toBe(true);
});

it("a cut with no way to read back leaves the save unconfirmed", async () => {
  const outcome = track(cut, cut);
  await expect(outcome.send()).rejects.toThrow();
  await expect(outcome.read()).rejects.toThrow();
  expect(outcome.unconfirmed()).toBe(true);
});

it("a cut followed by an untouched stored version is a confirmed failure", async () => {
  const outcome = track(cut, stored(3));
  await expect(outcome.send()).rejects.toThrow();
  await outcome.read();
  expect(outcome.unconfirmed()).toBe(false);
});

it("a cut where the stored version moved stays unconfirmed", async () => {
  const outcome = track(cut, stored(4));
  await expect(outcome.send()).rejects.toThrow();
  await outcome.read();
  expect(outcome.unconfirmed()).toBe(true);
});
