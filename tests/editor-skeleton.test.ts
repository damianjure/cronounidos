import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const SKELETON = readFileSync(
  "src/components/editor/editor-skeleton.tsx",
  "utf8",
);
const PAGE = readFileSync("src/app/(interno)/cronograma/[id]/page.tsx", "utf8");

describe("editor skeleton", () => {
  it("has header, action bar and 4-5 block rows from ui/skeleton", () => {
    expect(SKELETON).toContain('from "@/components/ui/skeleton"');
    expect(SKELETON).toMatch(/editor-skeleton-header/);
    expect(SKELETON).toMatch(/editor-skeleton-actions/);
    const rows = SKELETON.match(/BLOCK_ROWS\s*=\s*(\d+)/);
    expect(Number(rows?.[1])).toBeGreaterThanOrEqual(4);
    expect(Number(rows?.[1])).toBeLessThanOrEqual(5);
    expect(SKELETON).toMatch(/editor-skeleton-row/);
  });

  it("is shown by [id]/page.tsx through Suspense", () => {
    expect(PAGE).toMatch(/<Suspense\s+fallback=\{<EditorSkeleton/);
  });

  it("does not create loading.tsx in cronograma/[id] (it would hit live, close, teams)", () => {
    expect(existsSync("src/app/(interno)/cronograma/[id]/loading.tsx")).toBe(
      false,
    );
  });
});
