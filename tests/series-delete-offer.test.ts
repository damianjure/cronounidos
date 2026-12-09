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

async function seriesSection(
  summary: { count: number; canRename: boolean },
  messageTitles: string[] = [],
) {
  const query = (table: string) => {
    const data =
      table === "series"
        ? [{ id: "s1", title: "Serie de prueba", archived_at: null }]
        : table === "messages"
          ? messageTitles.map((title, n) => ({
              id: `m${n}`,
              title,
              series_id: "s1",
            }))
          : [];
    const chain: Record<string, unknown> = {
      then: (done: (v: unknown) => unknown) => done({ data, error: null }),
    };
    for (const name of ["select", "eq", "order"]) chain[name] = () => chain;
    return chain;
  };
  m.editor.mockResolvedValue({
    orgId: "o1",
    client: {
      from: query,
      rpc: async (name: string) =>
        name === "series_summary"
          ? { data: summary, error: null }
          : { data: null, error: null },
    },
  });
  const { prelude } = await prerender(
    await ContenidosView({
      query: { vista: "catalogo", tipo: "series" },
    }),
  );
  const html = await new Response(prelude).text();
  const start = html.indexOf('id="series"');
  return html.slice(start, html.indexOf("</section>", start));
}

it("offers to delete only a series with no meetings", async () => {
  const empty = await seriesSection({ count: 0, canRename: true });
  expect(empty).toContain("Sin usar todavía");
  expect(empty).toContain(">Eliminar</button>");
});

it("does not call a used series unused nor offer to delete it", async () => {
  const used = await seriesSection({ count: 2, canRename: true });
  expect(used).toContain("Usada en 2 reuniones");
  expect(used).not.toContain("Sin usar todavía");
  expect(used).not.toContain(">Eliminar</button>");
  expect(used).toContain(">Archivar</button>");
});

it("says a series has private meetings instead of calling it unused", async () => {
  const locked = await seriesSection({ count: 0, canRename: false });
  expect(locked).toContain("Usada en reuniones privadas");
  expect(locked).not.toContain("Sin usar todavía");
  expect(locked).not.toContain(">Eliminar</button>");
});

it("keeps the count of one meeting in singular", async () => {
  const one = await seriesSection({ count: 1, canRename: true });
  expect(one).toContain("Usada en 1 reunión");
});

it("S10: a series used only by a message is not «Sin usar todavía» and cannot be deleted", async () => {
  const html = await seriesSection({ count: 0, canRename: true }, [
    "Mensaje ficticio",
  ]);
  expect(html).not.toContain("Sin usar todavía");
  expect(html).toContain("Usada en 1 mensaje");
  expect(html).not.toContain(">Eliminar</button>");
});
