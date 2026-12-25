import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/public", () => ({ publicClient: () => null }));
vi.mock("@/lib/auth", () => ({
  accessContext: async () => ({ state: "anonymous" }),
}));
import Home from "../src/app/page";
import { readAppCss } from "./helpers/app-css";

it("the public agenda does not repeat the brand line the header already shows", async () => {
  const html = renderToStaticMarkup(
    await Home({ searchParams: Promise.resolve({}) }),
  );
  expect(html).toContain("<h1>Agenda</h1>");
  expect(html).not.toContain("Unidos para Servir");
});

it("the desktop top bar no longer repeats the brand line the sidebar shows", async () => {
  const { readFileSync } = await import("node:fs");
  const shell = readFileSync("src/components/shell.tsx", "utf8");
  // Only the sidebar logo block says it. The auth header now reads «Crono US» (owner, 15/12/2026; it said «Crono Unidos» since 12/12), link name included (WCAG 2.5.3).
  expect(shell.match(/Unidos para Servir/g)).toHaveLength(1);
  expect(shell).toContain("<span>Crono US</span>");
  expect(shell).toContain('aria-label="Crono US · agenda pública"');
  expect(shell).not.toContain('<span className="muted">Unidos para Servir');
  expect(readAppCss()).not.toMatch(/\.topbar > \.muted/);
});
