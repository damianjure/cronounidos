import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ nav: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/meeting-nav", () => ({
  loadMeetingNav: m.nav,
  canShareProgram: (nav: { canShare: boolean }) => nav.canShare,
}));
vi.mock("next/link", () => ({
  default: ({ children, ...props }: React.ComponentProps<"a">) =>
    React.createElement("a", props, children),
}));

import { ShareProgramLink } from "../src/components/meeting/share-program-link";

const draw = async () => {
  const node = await ShareProgramLink({ id: "m1" });
  return node ? renderToStaticMarkup(node) : "";
};

it("offers «Compartir programa» only to who can share it", async () => {
  m.nav.mockResolvedValue({ kind: "loaded", data: { canShare: true } });
  expect(await draw()).toContain('href="/cronograma/m1/compartir"');
  m.nav.mockResolvedValue({ kind: "loaded", data: { canShare: false } });
  expect(await draw()).toBe("");
  m.nav.mockResolvedValue({ kind: "failure" });
  expect(await draw()).toBe("");
});
