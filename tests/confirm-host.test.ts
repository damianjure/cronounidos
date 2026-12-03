import { expect, it } from "vitest";
import { confirmHost } from "../src/components/ui/confirm-dialog";

const root = (dialogs: string[]) => ({
  querySelectorAll: () => dialogs as unknown as HTMLElement[],
});

it("shows the confirmation inside the topmost open sheet", () => {
  expect(confirmHost(root(["sheet", "nested"]))).toBe("nested");
});

it("keeps the body when no sheet is open", () => {
  expect(confirmHost(root([]))).toBeNull();
});

// A dialog inside a sheet (QR) bubbles its «cancel» through React: closing it
// must not also move the sheet back.
it("a sheet ignores the cancel of a dialog nested inside it", async () => {
  const { readFileSync } = await import("node:fs");
  expect(readFileSync("src/components/ui/detail-sheet.tsx", "utf8")).toMatch(
    /onCancel=\{\(event\) => \{[\s\S]{0,200}event\.target !== event\.currentTarget\) return;/,
  );
});
