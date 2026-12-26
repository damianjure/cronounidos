import { expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
import { FlashToast } from "@/components/flash-toast";

it("marks the message it announces, for tests and assistive checks", () => {
  expect(
    renderToStaticMarkup(h(FlashToast, { message: "Borrador creado" })),
  ).toBe('<span hidden="" data-flash-toast="Borrador creado"></span>');
});

// «Cambios publicados.» already exists: the toast sits behind `result.ok` and
// `!silent`, so a failed save or the silent autosave never announce success.
it("announces published changes only after a confirmed, non-silent save", () => {
  const source = readFileSync(
    "src/components/editor/use-editor-persistence.ts",
    "utf8",
  );
  const ok = source.indexOf("if (result.ok) {");
  const toast = source.indexOf('"Cambios publicados."');
  const failure = source.indexOf("} else {", toast);
  expect(ok).toBeGreaterThan(-1);
  expect(toast).toBeGreaterThan(ok);
  expect(failure).toBeGreaterThan(toast);
  expect(source.slice(ok, toast)).toContain("if (!silent)");
});
