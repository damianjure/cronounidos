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
