import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

// Plan UI/UX, tanda 6 (17/12/2026): Material de Multimedia con el «‹ Materiales»
// arriba a la izquierda, la lista en letra normal, el estado a la derecha del
// nombre, «Marcar como preparado» de contorno y la ayuda en «Cómo funciona».
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  nav: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  notFound: vi.fn(),
  usePathname: () => "/material/x",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/components/meeting/meeting-nav", () => ({
  MeetingNav: () => "meeting-nav-marker",
}));
vi.mock("@/lib/meeting-nav", () => ({
  loadMeetingNav: m.nav,
  canShareProgram: () => false,
}));
vi.mock("@/components/copy-lyrics-button", () => ({
  CopyLyricsButton: () => null,
}));
import Material from "../src/app/(interno)/material/[id]/page";

const MEETING = "50000000-0000-4000-8000-000000000001";
const view = {
  locked: false,
  blocks: [
    {
      blockKey: "60000000-0000-4000-8000-000000000001",
      name: "Alabanza y adoración",
      position: 1,
      state: "new",
      contentVersion: "a".repeat(32),
      songs: [
        {
          songId: "80000000-0000-4000-8000-000000000001",
          title: "Camino del valle",
          lyrics: "Verso 1\nCoro",
        },
      ],
      notes: [
        {
          id: "90000000-0000-4000-8000-000000000001",
          title: "Orden",
          lyrics: "1. Entrada",
          byProduction: false,
        },
      ],
    },
    {
      blockKey: "60000000-0000-4000-8000-000000000002",
      name: "Mensaje",
      position: 2,
      state: "prepared",
      contentVersion: "b".repeat(32),
      songs: [],
      notes: [],
    },
  ],
};
const render = async (
  canMark = true,
  navOutcome?: unknown,
  linkUrl = "https://www.canva.com/design/x",
) => {
  m.rpc.mockImplementation(async (name: string) => {
    if (name === "get_material") return { data: view, error: null };
    if (name === "material_capabilities")
      return {
        data: { canMark, canLink: true, canNoteAll: false, noteBlocks: [] },
        error: null,
      };
    if (name === "list_block_links")
      return {
        data: [
          {
            id: "a0000000-0000-4000-8000-000000000001",
            blockKey: "60000000-0000-4000-8000-000000000001",
            area: "multimedia",
            label: "Presentación del mensaje",
            url: linkUrl,
          },
        ],
        error: null,
      };
    return { data: [], error: null };
  });
  m.nav.mockResolvedValue(
    navOutcome ?? {
      kind: "loaded",
      data: {
        title: "Domingo con cambios",
        date: "2026-12-27",
        status: "draft",
      },
    },
  );
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  return renderToStaticMarkup(
    await Material({
      params: Promise.resolve({ id: MEETING }),
      searchParams: Promise.resolve({}),
    }),
  );
};
beforeEach(() => vi.resetAllMocks());

it("«‹ Materiales» is the first thing on the page, a back-link above the title", async () => {
  const html = await render();
  const back = html.indexOf('class="back-link"');
  expect(back).toBeGreaterThanOrEqual(0);
  expect(html).toContain('href="/recursos?tab=materiales"');
  expect(back).toBeLessThan(html.indexOf("<h1"));
  expect(html).not.toContain("← Materiales");
});

it("the title is above the meeting header, like the other meeting subscreens", async () => {
  const html = await render();
  expect(html.indexOf("<h1")).toBeLessThan(html.indexOf("meeting-nav-marker"));
});

it("lyrics and notes are read in the normal typeface, not in a <pre>", async () => {
  const html = await render();
  expect(html).not.toContain("<pre");
  expect(html).toContain("lyrics-text");
  expect(html).toContain("Coro");
  expect(html).toContain("1. Entrada");
});

it("the state sits beside the activity name, not above it", async () => {
  const html = await render();
  const head = html.indexOf("material-block-head");
  expect(head).toBeGreaterThanOrEqual(0);
  const name = html.indexOf("Alabanza y adoración</h2>");
  const pill = html.indexOf(">Nuevo<", head);
  expect(name).toBeGreaterThan(head);
  expect(pill).toBeGreaterThan(name);
});

it("«Marcar como preparado» is an outline button, repeated by activity", async () => {
  const html = await render();
  const buttons = html.match(/<button[^>]*>[^<]*Marcar como preparado/g) ?? [];
  expect(buttons).toHaveLength(1); // only the block still «Nuevo»
  expect(buttons[0]).toContain("button-outline");
  expect(buttons[0]).not.toContain("button-primary");
});

it("the intro paragraph moves into a folded «Cómo funciona»", async () => {
  const html = await render();
  expect(html).toContain("<summary>Cómo funciona</summary>");
  const help = html.indexOf("<summary>Cómo funciona</summary>");
  const para = html.indexOf("hasta que lo marques como preparado");
  expect(para).toBeGreaterThan(help);
  // The page-heading no longer carries it.
  expect(html.indexOf("<h1")).toBeLessThan(help);
});

it("the meeting's name is said under the title, once, before the header", async () => {
  const html = await render();
  const h1 = html.indexOf("</h1>");
  const name = html.indexOf("Domingo con cambios");
  expect(name).toBeGreaterThan(h1);
  expect(name).toBeLessThan(html.indexOf("meeting-nav-marker"));
  expect(html.match(/Domingo con cambios/g)).toHaveLength(1);
  // The date is already in the meeting header: not repeated here.
  expect(html).not.toContain("27 dic");
});

it("without the meeting's name the screen still opens, with no empty line", async () => {
  const html = await render(true, { kind: "failure" });
  expect(html).toContain("Alabanza y adoración");
  expect(html).not.toContain("material-meeting");
});

it("each link is one row: its name and service on one line, «Quitar» beside it", async () => {
  const html = await render();
  const row = html.match(/<li class="link-row">[\s\S]*?<\/li>/)?.[0] ?? "";
  expect(row).toContain("Presentación del mensaje");
  expect(row).toContain("Canva");
  const text = row.match(
    /<span class="link-text">[\s\S]*?<\/span><\/span>/,
  )?.[0];
  expect(text).toContain("Presentación del mensaje");
  expect(text).toContain("Canva");
  expect(text).not.toContain("Quitar");
  expect(row.indexOf("Quitar")).toBeGreaterThan(row.indexOf("Canva"));
  expect(row).toContain("button-outline");
});

it("a generic «Enlace externo» is not repeated on the row: it says nothing and takes the room of the name", async () => {
  const html = await render(true, undefined, "https://example.invalid/guion");
  const row = html.match(/<li class="link-row">[\s\S]*?<\/li>/)?.[0] ?? "";
  expect(row).toContain("Presentación del mensaje");
  expect(row).not.toContain("Enlace externo");
  expect(row).toContain("Quitar");
});
