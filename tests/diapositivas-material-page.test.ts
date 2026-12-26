import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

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
vi.mock("@/components/meeting/meeting-nav", () => ({ MeetingNav: () => null }));
vi.mock("@/lib/meeting-nav", () => ({
  loadMeetingContents: async () => [],
  loadMeetingNav: async () => ({ kind: "not-found" }),
}));
vi.mock("@/components/copy-lyrics-button", () => ({
  CopyLyricsButton: () => null,
}));
import Material from "../src/app/(interno)/material/[id]/page";

// Etapa E · the slides a message passes on show up in Multimedia's «Material».
const MEETING = "50000000-0000-4000-8000-000000000001";
const BLOCK = "60000000-0000-4000-8000-000000000001";
const OTHER = "60000000-0000-4000-8000-000000000002";
const URL_A = "https://www.canva.com/design/AAA/view";
const block = {
  blockKey: BLOCK,
  name: "Alabanza",
  state: "new",
  contentVersion: "a".repeat(32),
  preparedAt: null,
  songs: [{ songId: OTHER, title: "Canción", lyrics: "Letra" }],
  notes: [],
};
const slidesFor = (key: string, name: string) => ({
  blockKey: key,
  name,
  position: 2,
  url: URL_A,
});
const mount = (blocks: object[], slides: unknown, slidesFail = false) => {
  m.rpc.mockImplementation(async (name: string) => {
    if (name === "get_material")
      return { data: { locked: false, blocks }, error: null };
    if (name === "get_message_slides")
      return slidesFail
        ? { data: null, error: { message: "boom" } }
        : { data: slides, error: null };
    if (name === "material_capabilities")
      return {
        data: {
          canMark: true,
          canLink: true,
          canNoteAll: false,
          noteBlocks: [],
        },
        error: null,
      };
    return { data: [], error: null };
  });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
};
const render = async () =>
  renderToStaticMarkup(
    await Material({
      params: Promise.resolve({ id: MEETING }),
      searchParams: Promise.resolve({}),
    }),
  );
beforeEach(() => vi.resetAllMocks());

it("shows «Diapositivas» as a link row inside the activity's own card", async () => {
  mount([block], [slidesFor(BLOCK, "Alabanza")]);
  const html = await render();
  expect(html).toContain("Diapositivas");
  expect(html).toContain(`href="${URL_A}"`);
  expect(html).toContain('rel="noopener noreferrer"');
  expect(html.match(/Alabanza/g)).toHaveLength(1);
  expect(m.rpc).toHaveBeenCalledWith("get_message_slides", {
    p_meeting: MEETING,
  });
});

it("an activity with only slides gets a light card: no state pill, no «Quitar»", async () => {
  mount([block], [slidesFor(OTHER, "Prédica")]);
  const html = await render();
  const card = html.slice(html.indexOf("Prédica") - 200);
  expect(card).toContain("Prédica");
  expect(card).toContain(`href="${URL_A}"`);
  const slidesCard = card.slice(0, card.indexOf("</section>"));
  expect(slidesCard).not.toContain("Nuevo");
  expect(slidesCard).not.toContain("Preparado");
  expect(slidesCard).not.toContain("Quitar");
  expect(slidesCard).not.toContain("Marcar como preparado");
});

it("«Todavía no hay material» shows only without blocks and without slides", async () => {
  mount([], []);
  expect(await render()).toContain("Todavía no hay material en esta reunión.");
  mount([], [slidesFor(OTHER, "Prédica")]);
  expect(await render()).not.toContain("Todavía no hay material");
});

it("a failed slides read says so and keeps the rest", async () => {
  mount([block], null, true);
  const html = await render();
  expect(html).toContain("No se pudieron cargar las diapositivas.");
  expect(html).toContain("Alabanza");
  expect(html).toContain("Letra");
  mount([block], { not: "a list" });
  expect(await render()).toContain("No se pudieron cargar las diapositivas.");
});
