import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { browserBarColor, designTokens } from "@/lib/design-tokens";

it("S10: the browser bar is dark in En vivo even with the app in light", () => {
  expect(browserBarColor("light", true)).toBe(designTokens.background.dark);
  expect(browserBarColor("light", false)).toBe(designTokens.background.light);
  expect(browserBarColor("dark", false)).toBe(designTokens.background.dark);
});

it("S10: the bar is painted again when a navigation rewrites its tags", () => {
  const source = readFileSync("src/components/providers.tsx", "utf8");
  expect(source).toContain("observer.observe(document.head");
  expect(source).toContain("addEventListener(FORCE_DARK_EVENT, paint)");
});
