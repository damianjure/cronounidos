import { beforeEach, expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";
import { songCountLabel } from "@/lib/music/repertoire";

const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
import { MaterialsLibrary } from "../src/components/material/materials-library";

const uuid = (n: number) =>
  `50000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const item = (n: number) => ({
  songId: uuid(100 + n),
  title: `Canción ${n}`,
  blockKey: uuid(200),
  position: n,
});
const music = (n: number) => ({
  scope: "music",
  version: 1,
  locked: false,
  canWrite: true,
  canShare: true,
  blocks: [],
  items: Array.from({ length: n }, (_, i) => item(i)),
});
const render = async () => {
  const { prelude } = await prerender(await MaterialsLibrary());
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
const mount = (views: Record<string, unknown>) => {
  m.rpc.mockImplementation(
    async (name: string, args: { p_meetings: string[] }) => ({
      // can_open_material (Multimedia link gate) answers a plain boolean;
      // get_material / list_block_links feed the per-meeting material state.
      data:
        name === "can_open_material"
          ? true
          : name === "get_material"
            ? null
            : name === "list_block_links"
              ? []
              : args.p_meetings.flatMap((id) => {
                  const v = views[id] as ReturnType<typeof music> | "error";
                  return v === "error"
                    ? []
                    : [{ meeting_id: id, shared: null, songs: v.items.length }];
                }),
      error: null,
    }),
  );
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: {
      rpc: (name: string, args: unknown) => m.rpc(name, args),
      from: () => {
        const c: Record<string, unknown> = {};
        let past = false;
        for (const k of ["select", "gte", "neq", "order", "is"]) c[k] = () => c;
        c.lt = () => {
          past = true;
          return c;
        };
        c.limit = () =>
          Promise.resolve({
            data: past
              ? []
              : [
                  { id: uuid(1), title: "Encuentro A", date: "2099-11-01" },
                  { id: uuid(2), title: "Encuentro B", date: "2099-11-08" },
                  { id: uuid(3), title: "Encuentro C", date: "2099-11-15" },
                ],
            error: null,
          });
        return c;
      },
    },
  });
};
beforeEach(() => vi.resetAllMocks());

it("labels the count of songs, never an invented number", () => {
  expect(songCountLabel(music(3) as never)).toBe("3 canciones");
  expect(songCountLabel(music(1) as never)).toBe("1 canción");
  expect(songCountLabel(music(0) as never)).toBe("Sin canciones");
  expect(songCountLabel({ scope: "shared", shared: null })).toBe(
    "Setlist sin compartir",
  );
  expect(songCountLabel(null)).toBeNull();
});

it("each upcoming meeting shows how many songs its repertoire has", async () => {
  mount({ [uuid(1)]: music(3), [uuid(2)]: music(0), [uuid(3)]: "error" });
  const html = await render();
  expect(html).toContain("3 canciones");
  expect(html).toContain("Sin canciones");
  // A meeting whose repertoire the caller cannot read just has no count.
  expect(html).toContain("Encuentro C");
  expect(html.match(/canci[oó]n/g)?.length).toBeLessThanOrEqual(3);
  // One batched count call plus the Multimedia gate; whoever can open the
  // material also reads its state per meeting (material and block links).
  expect(m.rpc).toHaveBeenCalledTimes(2 + 2 * 3);
  expect(m.rpc).toHaveBeenCalledWith("repertoire_song_counts", {
    p_meetings: [uuid(1), uuid(2), uuid(3)],
  });
  expect(m.rpc).toHaveBeenCalledWith("can_open_material", { p_org: "org" });
  expect(html).toContain(`href="/material/${uuid(1)}"`);
});

it("offers «Setlist» only where the caller can open it", async () => {
  mount({ [uuid(1)]: music(3), [uuid(2)]: music(0), [uuid(3)]: "error" });
  const html = await render();
  expect(html).toContain(`href="/repertorio/${uuid(1)}"`);
  expect(html).toContain(`href="/repertorio/${uuid(2)}"`);
  expect(html).not.toContain(`href="/repertorio/${uuid(3)}"`);
  expect(html).toContain(`href="/material/${uuid(3)}"`);
});

it("keeps the links when the access lookup itself fails", async () => {
  mount({});
  m.rpc.mockResolvedValue({ data: null, error: { message: "offline" } });
  expect(await render()).toContain(`href="/repertorio/${uuid(3)}"`);
});
