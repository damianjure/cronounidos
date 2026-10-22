import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
const css = readFileSync("src/app/globals.css", "utf8");
const block = (selector: string) =>
  css.slice(
    css.indexOf(`${selector} {`),
    css.indexOf("}", css.indexOf(`${selector} {`)),
  );
it("defines spacing, text and status tokens for light and dark themes", () => {
  for (const token of [
    "--space-1",
    "--space-6",
    "--text-xs",
    "--text-sm",
    "--text-md",
  ])
    expect(block(":root")).toContain(`${token}:`);
  for (const theme of [":root", ".dark"])
    for (const status of ["red", "yellow", "green", "gray"])
      expect(block(theme)).toContain(`--status-${status}:`);
});
it("keeps every font size at 13px or more", () => {
  expect(css.match(/font-size:\s*1[0-2]px/g) ?? []).toEqual([]);
  expect(block(":root")).toMatch(/--text-xs:\s*(13px|0\.8125rem)/);
});
it("the calendar paints status from tokens, not hard-coded colors", () => {
  const calendar = readFileSync(
    "src/components/calendar/calendar-month.tsx",
    "utf8",
  );
  expect(calendar.match(/#[0-9a-fA-F]{6}\b/g) ?? []).toEqual([]);
  expect(calendar).toContain("var(--status-red)");
});
it("the app serves its own web font with system fallbacks", () => {
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  expect(layout).toMatch(/from "next\/font\/google"/);
  expect(layout).toContain("Nunito_Sans");
  expect(css).toMatch(/font-family:\s*var\(--font-sans\),[^;]*sans-serif/);
});
it("the sidebar's public agenda link is a full touch target", () => {
  expect(css).toMatch(/\.sidebar-footer a\s*\{[^}]*min-height:\s*44px/);
});
it("components do not use Tailwind's 12px text either", async () => {
  const { execFileSync } = await import("node:child_process");
  let hits = "";
  try {
    hits = execFileSync("grep", ["-rlw", "--include=*.tsx", "text-xs", "src"], {
      encoding: "utf8",
    }).trim();
  } catch {
    // grep exits 1 when nothing matches.
  }
  expect(hits).toBe("");
});
