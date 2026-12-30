import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Error(`redirect:${url}`);
  }),
  notFound: vi.fn(),
  usePathname: () => "/material/x",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/components/meeting/meeting-nav", () => ({ MeetingNav: () => null }));
// The page reads the meeting's name; this test is about links, not about it.
vi.mock("@/lib/meeting-nav", () => ({
  loadMeetingContents: async () => [],
  loadMeetingNav: async () => ({ kind: "not-found" }),
}));
vi.mock("@/components/copy-lyrics-button", () => ({
  CopyLyricsButton: () => null,
}));
import Material from "../src/app/(interno)/material/[id]/page";
import { removeLink } from "../src/app/(interno)/material/[id]/actions";

const MEETING = "50000000-0000-4000-8000-000000000001";
const BLOCK = "60000000-0000-4000-8000-000000000001";
const LINK = "70000000-0000-4000-8000-000000000001";
const mount = (view: unknown, canLink = true, code = "42501") => {
  m.rpc.mockImplementation(async (name: string) => {
    if (name === "get_material")
      return view === null
        ? { data: null, error: { code, message: "Forbidden" } }
        : { data: view, error: null };
    if (name === "list_block_links")
      return {
        data: [
          {
            id: LINK,
            blockKey: BLOCK,
            area: "multimedia",
            label: "Placa",
            url: "https://example.com/placa",
          },
        ],
        error: null,
      };
    if (name === "material_capabilities")
      return {
        data: { canMark: true, canLink, canNoteAll: false, noteBlocks: [] },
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

it("S8: the no-access state has a way back to Recursos", async () => {
  mount(null);
  const html = await render();
  expect(html).toContain("lo ven Multimedia");
  expect(html).toContain('href="/recursos?tab=materiales"');
  expect(html).not.toContain("Reintentar");
});
it("a failed read is not told as a lack of permission, and can be retried", async () => {
  mount(null, true, "XX000");
  const html = await render();
  expect(html).toContain("No se pudo cargar el material. Reintentá.");
  expect(html).toContain("Reintentar</button>");
  expect(html).not.toContain("lo ven Multimedia");
});

const view = {
  locked: false,
  blocks: [
    {
      blockKey: BLOCK,
      name: "Alabanza",
      position: 1,
      state: "new",
      contentVersion: "a".repeat(32),
      songs: [],
      notes: [],
    },
  ],
};

it("S10: whoever may link can remove a link from the material", async () => {
  mount(view, true);
  const html = await render();
  expect(html).toContain("Quitar");
  expect(html).toContain(LINK);
  mount(view, false);
  expect(await render()).not.toContain("Quitar");
});

it("S10: removing a link calls the same guarded function as the repertoire", async () => {
  mount(view);
  m.rpc.mockResolvedValue({ data: null, error: null });
  const f = new FormData();
  f.set("meetingId", MEETING);
  f.set("linkId", LINK);
  await expect(removeLink(f)).rejects.toThrow(
    `redirect:/material/${MEETING}?ok=enlace-quitado`,
  );
  expect(m.rpc).toHaveBeenCalledWith("remove_block_link", { p_link: LINK });
});

it("S10: a refused removal reports the reason", async () => {
  mount(view);
  m.rpc.mockResolvedValue({
    data: null,
    error: { code: "42501", message: "Forbidden" },
  });
  const f = new FormData();
  f.set("meetingId", MEETING);
  f.set("linkId", LINK);
  await expect(removeLink(f)).rejects.toThrow(
    `redirect:/material/${MEETING}?error=permiso`,
  );
});
