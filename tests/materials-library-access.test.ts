import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
import { MaterialsLibrary } from "../src/components/material/materials-library";

const MEETING = "50000000-0000-4000-8000-000000000001";
type Row = { id: string; title: string; date: string };
const LATER = "50000000-0000-4000-8000-000000000002";
const OLD = "50000000-0000-4000-8000-000000000003";
let upcoming: Row[], before: Row[];
const mount = (canOpen: boolean | null) => {
  m.rpc.mockImplementation(async (name: string) => {
    if (name === "can_open_material")
      return canOpen === null
        ? { data: null, error: { message: "missing" } }
        : { data: canOpen, error: null };
    if (name === "repertoire_song_counts")
      return {
        data: [MEETING, LATER, OLD].map((id) => ({
          meeting_id: id,
          shared: true,
          songs: 2,
        })),
        error: null,
      };
    return { data: null, error: null };
  });
  const from = () => {
    let past = false;
    const chain: Record<string, unknown> = {};
    for (const k of ["select", "is", "gte", "neq", "order"])
      chain[k] = () => chain;
    chain.lt = () => {
      past = true;
      return chain;
    };
    chain.limit = async () => ({ data: past ? before : upcoming, error: null });
    return chain;
  };
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { from, rpc: m.rpc },
  });
};
const render = async () => renderToStaticMarkup(await MaterialsLibrary());
beforeEach(() => {
  vi.resetAllMocks();
  upcoming = [{ id: MEETING, title: "Reunión ficticia", date: "2030-01-05" }];
  before = [];
});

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

it("the next meeting starts with the days left", async () => {
  mount(true);
  expect(await render()).toMatch(
    /<div class="material-meeting"><span class="date-tile" aria-hidden="true">/,
  );
});

it("each row dates the meeting short, with the year when it is not this one", async () => {
  mount(true);
  const html = await render();
  expect(html).toContain("Sáb 05/01/2030");
  expect(html).not.toContain("de enero de 2030");
});

// Owner, 29/12/2026: the next meeting on top, the rest one row each, past folded.
it.each([true, false])(
  "puts the next meeting on top, the rest in rows and the past folded (Multimedia: %s)",
  async (canOpen) => {
    upcoming.push({ id: LATER, title: "La siguiente", date: "2030-01-12" });
    before = [{ id: OLD, title: "La pasada", date: "2020-01-05" }];
    mount(canOpen);
    const html = await render();
    expect(html.match(/class="material-meeting"/g)).toHaveLength(1);
    const [top, rest] = html.split("Después");
    expect(top).toContain("Reunión ficticia");
    expect(top).not.toContain("La siguiente");
    const [rows, past] = rest.split('<details class="panel song-fold">');
    expect(rows).toContain("La siguiente");
    expect(rows).not.toContain("La pasada");
    expect(past).toContain("1 reunión");
    expect(past).toContain("La pasada");
    // Who opens both unfolds the row to choose; for the rest it is the link.
    expect(rows.includes(`<a href="/repertorio/${LATER}">`)).toBe(!canOpen);
    expect(rows.includes(`href="/material/${LATER}"`)).toBe(canOpen);
  },
);
