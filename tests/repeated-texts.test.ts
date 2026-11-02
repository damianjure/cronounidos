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
