import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { toInitialNav } from "../src/lib/nav-initial";
import type { NavContext } from "../src/lib/nav";

const context: NavContext = {
  admin: true,
  special: "admin",
  programLevel: null,
  areas: [],
};

describe("menu resolved on the server (no layout shift on first paint)", () => {
  it("an approved person starts with their menu and user id", () => {
    expect(
      toInitialNav({ state: "approved", user: { id: "u1" } }, context),
    ).toEqual({ access: "approved", context, userId: "u1" });
  });

  it("a pending or anonymous visitor starts without a menu", () => {
    expect(
      toInitialNav({ state: "pending", user: { id: "u2" } }, null),
    ).toEqual({ access: "pending", context: null, userId: "u2" });
    expect(toInitialNav({ state: "anonymous" }, null)).toEqual({
      access: "anonymous",
      context: null,
      userId: null,
    });
  });

  it("without Supabase the browser keeps deciding, as before", () => {
    expect(toInitialNav({ state: "unconfigured" }, null)).toBeUndefined();
  });

  it("an approved person whose roles failed to load is left to the browser", () => {
    expect(
      toInitialNav({ state: "approved", user: { id: "u1" } }, null),
    ).toBeUndefined();
  });

  it("the root layout passes it to the shell, which starts from it", () => {
    const layout = readFileSync("src/app/layout.tsx", "utf8");
    const shell = readFileSync("src/components/shell.tsx", "utf8");
    const hook = readFileSync("src/components/use-nav-context.ts", "utf8");
    // Handed over as a promise: awaiting it here would keep the page itself from
    // starting its reads until the menu is ready.
    expect(layout).toMatch(/const start = loadShellStart\(\);/);
    expect(layout).not.toMatch(/\bawait\b.*;/);
    expect(layout).toMatch(/<Shell start=\{start\}>/);
    expect(shell).toMatch(
      /const \{ initialNav, supportHref, guideHref \} = start\s+\? use\(start\)/,
    );
    expect(shell).toMatch(/useNavContext\(path, initialNav\)/);
    // The browser reuses the server's answer instead of asking again.
    expect(hook).toMatch(/lastNav = \{\s*userId: initial\.userId/);
  });
});
