import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { defaultConfirmationMeeting } from "../src/lib/confirmations/default-meeting";

// F2-16: /confirmaciones opened on the first meeting of the list, which is the
// oldest (the list is ordered by date). It opens on the next one instead.
const m = (id: string, date: string) => ({ id, title: id, date });
const list = [
  m("pasada", "2026-11-08"),
  m("hoy", "2026-11-19"),
  m("proxima", "2026-11-22"),
];

it("opens on the next meeting, today's included, not the past one", () => {
  expect(defaultConfirmationMeeting(list, "2026-11-19")?.id).toBe("hoy");
  expect(defaultConfirmationMeeting(list, "2026-11-20")?.id).toBe("proxima");
});

it("falls back to the latest past meeting when none is ahead", () => {
  expect(defaultConfirmationMeeting(list, "2026-12-01")?.id).toBe("proxima");
});

it("has no default for an empty list", () => {
  expect(defaultConfirmationMeeting([], "2026-11-19")).toBeUndefined();
});

it("the page uses it only when the url names no meeting", () => {
  const page = readFileSync(
    "src/app/(interno)/confirmaciones/page.tsx",
    "utf8",
  );
  expect(page).toMatch(
    /query\.meeting \?\? defaultConfirmationMeeting\(meetings, argentinaDate\(\)\)\?\.id/,
  );
});
