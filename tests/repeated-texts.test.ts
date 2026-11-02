import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { responsiblesLabel } from "@/lib/editor/presentation";

vi.mock("@/lib/supabase/public", () => ({ publicClient: () => null }));
import Home from "../src/app/page";

it("says «1 responsable» or «N responsables», never «responsable(s)»", () => {
  expect(responsiblesLabel(1)).toBe("1 responsable");
  expect(responsiblesLabel(3)).toBe("3 responsables");
  expect(responsiblesLabel(0)).toBe("");
});

it("the public agenda does not repeat the brand line the header already shows", async () => {
  const html = renderToStaticMarkup(await Home());
  expect(html).toContain("<h1>Agenda</h1>");
  expect(html).not.toContain("Unidos para Servir");
});

it("the desktop top bar no longer repeats the brand line the sidebar shows", async () => {
  const { readFileSync } = await import("node:fs");
  const shell = readFileSync("src/components/shell.tsx", "utf8");
  // Only the two logo blocks (sidebar and guest header) say it.
  expect(shell.match(/Unidos para Servir/g)).toHaveLength(2);
  expect(shell).not.toContain('<span className="muted">Unidos para Servir');
  expect(readFileSync("src/app/globals.css", "utf8")).not.toMatch(
    /\.topbar > \.muted/,
  );
});
