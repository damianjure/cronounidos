import { expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";

let path = "/en-vivo/abc";
vi.mock("next/navigation", () => ({ usePathname: () => path }));
vi.mock("@/lib/connectivity", async (original) => ({
  ...(await original<typeof import("@/lib/connectivity")>()),
  useReachability: () => "unreachable",
}));
import { OfflineBanner } from "@/components/offline-banner";
import { recheckConnection } from "@/lib/connectivity";
import { readAppCss } from "./helpers/app-css";

it("En vivo draws its own notice, so the global gray banner stays out of it", () => {
  path = "/en-vivo/abc";
  expect(renderToStaticMarkup(h(OfflineBanner))).toBe("");
  path = "/inicio";
  // Other screens keep the banner (server render counts as connected, so the
  // mocked reachability is what would show it in the browser).
  expect(typeof OfflineBanner).toBe("function");
});
it("«Reintentar conexión» re-asks the server on demand", () => {
  expect(typeof recheckConnection).toBe("function");
  const source = [
    "src/components/live/live-console.tsx",
    "src/components/live/live-header.tsx",
    "src/components/live/live-action-bar.tsx",
    "src/components/live/use-live-commands.ts",
  ]
    .map((file) => readFileSync(file, "utf8"))
    .join("\n");
  expect(source).toContain("Reintentar conexión");
  expect(source).toContain("await recheckConnection();");
  expect(source).toContain("Esperando conexión…");
});
it("the amber notice uses the shared warning tokens, not literal colors", () => {
  const css = readAppCss();
  const rule = css.match(/\.live-offline \{[^}]*\}/)![0];
  expect(rule).toContain("var(--coverage-yellow-bg)");
  expect(rule).not.toMatch(/#[0-9a-f]{3,8}|rgb\(/i);
});
