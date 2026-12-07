import { prerender } from "react-dom/static";
import { expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ editor: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/editor/server", () => ({
  editorContext: m.editor,
  EditorPermissionDeniedError: class extends Error {},
}));
vi.mock("@/lib/auth", () => ({
  accessContext: vi.fn(),
  requireAccess: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  notFound: vi.fn(),
  usePathname: () => "/recursos",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/lib/contents/load", () => ({
  loadContentsByMeeting: async () => ({
    upcoming: [],
    past: [],
    usage: {
      series: new Map(),
      messages: new Map(),
      songs: new Map(),
      resources: new Map(),
      announcements: new Map(),
    },
  }),
}));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: React.ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import { ContenidosView } from "@/components/contenidos/contenidos-view";

async function catalog(query: Record<string, string> = {}) {
  const rows: Record<string, unknown[]> = {
    announcements: Array.from({ length: 23 }, (_, i) => ({
      id: `a${i}`,
      title: `Anuncio ${i + 1}`,
    })),
    messages: [{ id: "m1", title: "Mensaje de prueba" }],
  };
  const from = vi.fn((table: string) => {
    const data = rows[table] ?? [];
    const chain: Record<string, unknown> = {
      then: (done: (v: unknown) => unknown) => done({ data, error: null }),
    };
    for (const name of ["select", "eq", "order"]) chain[name] = () => chain;
    return chain;
  });
  m.editor.mockResolvedValue({
    orgId: "o1",
    client: { from, rpc: async () => ({ data: null, error: null }) },
  });
  const { prelude } = await prerender(
    await ContenidosView({ query: { vista: "catalogo", ...query } }),
  );
  const html = (await new Response(prelude).text()).replaceAll("<!-- -->", "");
  return { html, tables: from.mock.calls.map(([table]) => table) };
}

it("shows one type at a time, announcements first, without songs", async () => {
  const { html, tables } = await catalog();
  expect(html).toContain("23 anuncios");
  expect(html).toContain("+ Anuncio");
  expect(html).not.toContain("Mensaje de prueba");
  expect(tables).not.toContain("songs");
  const messages = await catalog({ tipo: "messages" });
  expect(messages.html).toContain("Mensaje de prueba");
  expect(messages.html).toContain("1 mensaje");
  expect(messages.html).not.toContain("Anuncio 1");
});

it("keeps every row closed and folds what is past the first 20", async () => {
  const { html } = await catalog();
  expect(html).not.toMatch(/<details[^>]*class="fold-row"[^>]*open/);
  expect(html).toContain("Ver 3 más");
  expect(html.indexOf("Ver 3 más")).toBeGreaterThan(
    html.indexOf("Anuncio 20<"),
  );
  expect(html.indexOf("Ver 3 más")).toBeLessThan(html.indexOf("Anuncio 21<"));
});
