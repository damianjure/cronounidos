import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Desktop audit 2026-11-03 (A5): 89 of 90 screens shared the title «Crono US».
// The root layout adds « · Crono US»; each page (or its layout) names itself.
function find(dir: string, name: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return find(path, name);
    return entry === name ? [path] : [];
  });
}
const pages = find("src/app", "page.tsx");
// These name themselves after what they show.
const dynamic = new Set(["src/app/reuniones/[id]/page.tsx"]);
const title = /export const metadata = \{\s*title:\s*"([^"]+)"/;

describe("page titles", () => {
  it("finds the app routes", () => expect(pages.length).toBeGreaterThan(40));
  for (const page of pages) {
    it(`${page} has its own title`, () => {
      const own = readFileSync(page, "utf8");
      if (dynamic.has(page)) {
        expect(own).toContain("export async function generateMetadata");
        return;
      }
      const layout = page.replace("page.tsx", "layout.tsx");
      let text = title.exec(own)?.[1];
      if (!text) {
        try {
          text = title.exec(readFileSync(layout, "utf8"))?.[1];
        } catch {
          /* no layout */
        }
      }
      expect(text, "missing metadata title").toBeTruthy();
      // The template already appends the brand: no suffix in the page title.
      expect(text).not.toMatch(/Crono US/);
    });
  }
  it("titles are distinct except for intentional pairs", () => {
    const seen = new Map<string, string>();
    const dupes: string[] = [];
    for (const page of pages) {
      const text = title.exec(readFileSync(page, "utf8"))?.[1];
      if (!text) continue;
      if (seen.has(text)) dupes.push(`${text}: ${seen.get(text)} / ${page}`);
      seen.set(text, page);
    }
    expect(dupes).toEqual([]);
  });
});
