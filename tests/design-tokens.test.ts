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
const token = (theme: string, name: string) => {
  const value = block(theme).match(
    new RegExp(`(?:^|[\\s;{])${name}:\\s*(#[0-9a-fA-F]{3,6})\\b`),
  )?.[1];
  if (!value)
    throw new Error(
      `${theme} ${name} must be a literal hex color for contrast checks`,
    );
  return value;
};
const luminance = (hex: string) => {
  const full =
    hex.length === 4 ? `#${[...hex.slice(1)].map((c) => c + c).join("")}` : hex;
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(full.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
it("uses the approved blue palette in light and dark themes", () => {
  expect(token(":root", "--bg")).toBe("#f3f0ed");
  expect(token(":root", "--text")).toBe("#302d2b");
  expect(token(":root", "--accent")).toBe("#1b4f89");
  expect(token(".dark", "--bg")).toBe("#191b1f");
  expect(token(".dark", "--panel")).toBe("#24272d");
  expect(token(".dark", "--accent")).toBe("#a9c9f2");
  expect(token(".dark", "--accent-fill")).toBe("#1b4f89");
  for (const theme of [":root", ".dark"])
    expect(block(theme)).toContain("--sidebar: var(--bg);");
});
it("keeps text at 4.5:1 and controls at 3:1 in both themes", () => {
  for (const theme of [":root", ".dark"]) {
    const t = (name: string) => token(theme, name);
    for (const surface of ["--bg", "--panel", "--wash"]) {
      expect(contrast(t("--text"), t(surface))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t("--muted"), t(surface))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t("--accent"), t(surface))).toBeGreaterThanOrEqual(4.5);
    }
    for (const surface of ["--bg", "--panel"]) {
      expect(contrast(t("--control"), t(surface))).toBeGreaterThanOrEqual(3);
      for (const status of ["red", "yellow", "green", "gray"])
        expect(
          contrast(t(`--status-${status}`), t(surface)),
        ).toBeGreaterThanOrEqual(4.5);
    }
    expect(
      contrast(t("--on-accent"), t("--accent-fill")),
    ).toBeGreaterThanOrEqual(4.5);
  }
});
it("browser chrome colors match the page background", async () => {
  const { THEME_COLORS } = await import("../src/lib/theme-colors");
  expect(THEME_COLORS.light).toBe(token(":root", "--bg"));
  expect(THEME_COLORS.dark).toBe(token(".dark", "--bg"));
  // Owner decision 28/10/2026: installed PWA chrome uses the warm gray
  // background, not the accent blue.
  const { default: manifest } = await import("../src/app/manifest");
  expect(manifest()).toMatchObject({
    theme_color: THEME_COLORS.light,
    background_color: THEME_COLORS.light,
  });
  const offline = readFileSync("public/offline.html", "utf8");
  expect(offline).toContain(
    `name="theme-color" content="${THEME_COLORS.light}"`,
  );
  expect(offline).toContain(`background:${THEME_COLORS.light}`);
});
