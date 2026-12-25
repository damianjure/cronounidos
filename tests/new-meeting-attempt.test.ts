import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/app/(interno)/cronograma/actions", () => ({}));
vi.mock("@/lib/rehearsal-actions", () => ({}));
import { CreationProblem } from "../src/components/editor/creation-notices";
import { stampAttempt } from "../src/lib/new-meeting";

// UX 1b: one id per attempt, stable while nothing chosen changes.
function form(entries: [string, string][]) {
  const data = new FormData();
  for (const [key, value] of entries) data.append(key, value);
  return data;
}
let next = 0;
const newId = () => `id-${++next}`;
const chosen: [string, string][] = [
  ["title", "Culto"],
  ["date", "2029-11-04"],
  ["teamIds", "a"],
  ["teamIds", "b"],
];

it("a retry with the same choices keeps the id", () => {
  const first = form(chosen);
  const attempt = stampAttempt(null, first, newId);
  const again = form([...chosen].reverse());
  stampAttempt(attempt, again, newId);
  expect(again.get("requestId")).toBe(first.get("requestId"));
});

it("changing anything chosen makes another attempt", () => {
  const first = form(chosen);
  const attempt = stampAttempt(null, first, newId);
  const changed = form([...chosen.slice(0, 3), ["teamIds", "c"]]);
  stampAttempt(attempt, changed, newId);
  expect(changed.get("requestId")).not.toBe(first.get("requestId"));
});

it("what was confirmed stays for the retry, without changing the id", () => {
  const first = form([...chosen, ["ack", "yes"], ["forceDuplicate", "yes"]]);
  const attempt = stampAttempt(null, first, newId);
  // The warning and the duplicate question are gone from the screen.
  const retry = form(chosen);
  stampAttempt(attempt, retry, newId);
  expect(retry.get("requestId")).toBe(first.get("requestId"));
  expect(retry.get("ack")).toBe("yes");
  expect(retry.get("forceDuplicate")).toBe("yes");
  // Another date asks again.
  const other = form([
    ["title", "Culto"],
    ["date", "2029-11-11"],
  ]);
  stampAttempt(attempt, other, newId);
  expect(other.get("ack")).toBeNull();
});

const shown = (retry?: string) =>
  renderToStaticMarkup(
    h(CreationProblem, {
      state: {
        message: "Detalle.",
        ...(retry ? { fieldErrors: { retry } } : {}),
      },
    }),
  );
it("only a certain failure says the meeting was not created", () => {
  expect(shown("notCreated")).toContain("No se creó la reunión");
  expect(shown("unconfirmed")).toContain("No pudimos confirmar la reunión");
  expect(shown("unconfirmed")).not.toContain("No se creó");
  expect(shown()).not.toContain("<strong>");
});
