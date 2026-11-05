import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it, vi } from "vitest";
import { GET } from "@/app/offline.css/route";
const html = readFileSync("public/offline.html", "utf8");
function theme(
  preference: string | null,
  systemDark: boolean,
  pathname = "/inicio",
  blocked = false,
) {
  const toggle = vi.fn();
  const appendChild = vi.fn();
  const media = { matches: systemDark, addEventListener: vi.fn() };
  const sandbox = {
    document: {
      documentElement: { classList: { toggle } },
      head: { appendChild },
      createElement: () => ({}),
      querySelector: () => null,
    },
    window: {
      localStorage: {
        getItem: () => {
          if (blocked) throw Error("denied");
          return preference;
        },
      },
      matchMedia: () => media,
      addEventListener: vi.fn(),
    },
    location: { pathname },
    getComputedStyle: () => ({ getPropertyValue: () => "" }),
  };
  const script = html.match(
    /<script id="offline-theme">([\s\S]*?)<\/script>/,
  )?.[1];
  expect(script).toBeTruthy();
  runInNewContext(script!, sandbox);
  return { toggle, appendChild, media };
}
it.each([
  ["dark", false, true],
  ["light", true, false],
  ["system", true, true],
  ["system", false, false],
  [null, true, true],
  ["unknown", true, true],
] as const)("resolves %s with system dark=%s", (pref, systemDark, expected) => {
  expect(theme(pref, systemDark).toggle).toHaveBeenCalledWith("dark", expected);
});
it("uses the system when storage is blocked", () => {
  expect(theme(null, true, "/inicio", true).toggle).toHaveBeenCalledWith(
    "dark",
    true,
  );
});
it.each([
  ["/inicio", "/offline.css"],
  ["/crono/inicio", "/crono/offline.css"],
  ["/cronometro", "/offline.css"],
])("scopes CSS for %s", (path, href) => {
  expect(theme(null, false, path).appendChild).toHaveBeenCalledWith(
    expect.objectContaining({ rel: "stylesheet", href }),
  );
});
it("serves the exact single-source tokens with offline layout, without user state", async () => {
  const response = GET();
  expect(response.headers.get("content-type")).toContain("text/css");
  const css = await response.text();
  expect(css).toContain(readFileSync("src/app/tokens.css", "utf8"));
  expect(css).toContain("background: var(--bg)");
  expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
});
