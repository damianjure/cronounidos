import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/public", () => ({ publicClient: () => null }));
vi.mock("@/lib/auth", () => ({
  accessContext: async () => ({ state: "anonymous" }),
}));
import Home from "../src/app/page";

it("the public agenda does not repeat the brand line the header already shows", async () => {
  const html = renderToStaticMarkup(await Home());
  expect(html).toContain("<h1>Agenda</h1>");
  expect(html).not.toContain("Unidos para Servir");
});

it("the desktop top bar no longer repeats the brand line the sidebar shows", async () => {
  const { readFileSync } = await import("node:fs");
  const shell = readFileSync("src/components/shell.tsx", "utf8");
  // Two logo blocks (sidebar and guest header) say it, plus the auth-header link name, which must contain its visible text (WCAG 2.5.3).
  expect(shell.match(/Unidos para Servir/g)).toHaveLength(3);
  expect(shell).not.toContain('<span className="muted">Unidos para Servir');
  expect(readFileSync("src/app/globals.css", "utf8")).not.toMatch(
    /\.topbar > \.muted/,
  );
});
