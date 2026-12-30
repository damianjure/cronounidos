import { globSync, readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const APP = "src/app/(interno)";
const read = (file: string) => readFileSync(file, "utf8");

describe("a remembered copy and the last save", () => {
  let screens: typeof import("@/lib/remembered-screens");
  beforeEach(async () => {
    vi.resetModules();
    screens = await import("@/lib/remembered-screens");
  });

  it("is not read again when nothing was saved", () => {
    expect(screens.isOlderThanLastSave("a")).toBe(false);
    expect(screens.isOlderThanLastSave("a")).toBe(false);
  });

  it("is read again when it comes back after a save", () => {
    screens.isOlderThanLastSave("a");
    screens.noteSaved();
    expect(screens.isOlderThanLastSave("a")).toBe(true);
  });

  it("a copy drawn after the save is up to date", () => {
    screens.noteSaved();
    expect(screens.isOlderThanLastSave("b")).toBe(false);
    expect(screens.isOlderThanLastSave("b")).toBe(false);
  });
});

describe("which screens are remembered", () => {
  const remembered = globSync("src/app/**/page.tsx")
    .filter((file) => read(file).includes("unstable_dynamicStaleTime"))
    .sort();

  it("only the main ones: never En vivo, Bandeja or one meeting", () => {
    expect(remembered).toEqual(
      [
        "calendario",
        "cronograma",
        "inicio",
        "mi-area",
        "mi-servicio",
        "personas",
        "recursos",
      ].map((name) => `${APP}/${name}/page.tsx`),
    );
  });

  it("each one for 30 seconds, and read again after a save", () => {
    for (const file of remembered) {
      expect(read(file), file).toContain(
        "export const unstable_dynamicStaleTime = 30;",
      );
      expect(read(file), file).toContain("<RereadAfterSave />");
    }
  });
});

// A save that neither calls revalidatePath nor noteSaved would leave the old
// list on screen for up to 30 seconds.
describe("saves that change a remembered screen say so", () => {
  it.each([
    ["src/components/editor/use-editor-persistence.ts", 1],
    ["src/components/editor/use-duplicate-meeting.ts", 1],
    ["src/components/editor/review-panel.tsx", 2],
  ])("%s", (file, times) => {
    expect(read(file).match(/noteSaved\(\);/g)).toHaveLength(times);
  });
  it.each([
    [`${APP}/administracion/actions.ts`, 2],
    [`${APP}/administracion/personas/actions.ts`, 2],
    [`${APP}/cronograma/[id]/actions.ts`, 1],
  ])("%s", (file, times) => {
    expect(read(file).match(/revalidatePath\("/g)).toHaveLength(times);
  });
});
