import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
import { MaterialsLibrary } from "../src/components/material/materials-library";

const MEETING = "50000000-0000-4000-8000-000000000001";
const mount = (canOpen: boolean | null) => {
  m.rpc.mockImplementation(async (name: string) => {
    if (name === "can_open_material")
      return canOpen === null
        ? { data: null, error: { message: "missing" } }
        : { data: canOpen, error: null };
    if (name === "repertoire_song_counts")
      return {
        data: [{ meeting_id: MEETING, shared: true, songs: 2 }],
        error: null,
      };
    return { data: null, error: null };
  });
  const chain: Record<string, unknown> = {};
  for (const k of ["select", "is", "gte", "neq", "order"])
    chain[k] = () => chain;
  chain.limit = async () => ({
    data: [{ id: MEETING, title: "Reunión ficticia", date: "2030-01-05" }],
    error: null,
  });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { from: () => chain, rpc: m.rpc },
  });
};
const render = async () => renderToStaticMarkup(await MaterialsLibrary());
beforeEach(() => vi.resetAllMocks());

it("S8: «Material de Multimedia» is offered only to who can open it", async () => {
  mount(true);
  expect(await render()).toMatch(/Material de <\/span>Multimedia<\/a>/);
  mount(false);
  const html = await render();
  expect(html).not.toContain("Multimedia</a>");
  expect(html).toContain("Setlist");
});

it("S8: when the answer is missing the link is not offered", async () => {
  mount(null);
  expect(await render()).not.toContain("Multimedia</a>");
});

it("each meeting starts with the days left", async () => {
  mount(true);
  expect(await render()).toMatch(
    /<li class="material-meeting"><span class="date-tile" aria-hidden="true">/,
  );
});

it("each row dates the meeting short, with the year when it is not this one", async () => {
  mount(true);
  const html = await render();
  expect(html).toContain("Sáb 05/01/2030");
  expect(html).not.toContain("de enero de 2030");
});
