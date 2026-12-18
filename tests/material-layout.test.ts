import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

// Plan UI/UX, tanda 6 (17/12/2026): Material de Multimedia con el «‹ Materiales»
// arriba a la izquierda, la lista en letra normal, el estado a la derecha del
// nombre, «Marcar como preparado» de contorno y la ayuda en «Cómo funciona».
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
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
const render = async (canMark = true) => {
  m.rpc.mockImplementation(async (name: string) => {
    if (name === "get_material") return { data: view, error: null };
    if (name === "material_capabilities")
      return {
        data: { canMark, canLink: true, canNoteAll: false, noteBlocks: [] },
        error: null,
      };
    return { data: [], error: null };
  });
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
