import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { LiveCloseConfirm } from "@/components/live/live-close-confirm";

// F16: the «I understand it is final» box must not survive leaving the dialog,
// nor be shared between the two places that offer the closing.
const console_ = [
  "src/components/live/live-console.tsx",
  "src/components/live/live-action-bar.tsx",
  "src/components/live/live-dialogs.tsx",
]
  .map((file) => readFileSync(file, "utf8"))
  .join("\n");

it("starts unchecked with the closing button disabled", () => {
  const html = renderToStaticMarkup(
    h(LiveCloseConfirm, { disabled: false, onConfirm: () => {} }),
  );
  expect(html).not.toContain("checked");
  expect(html).toMatch(/<button[^>]*disabled=""/);
});

it("keeps the box local to each place, never in the console state", () => {
  expect(console_).not.toContain("closeAcknowledged");
  expect(console_.match(/<LiveCloseConfirm/g)).toHaveLength(2);
});

it("remounts the fold's box every time the fold is closed", () => {
  expect(console_).toContain("key={closeFoldRound}");
});
