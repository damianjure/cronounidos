import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));

import { loadDeskMaterials } from "@/lib/materials-desk-load";
import { chosenMeeting, deskDay, previewPath } from "@/lib/materials-desk";
import { placesByItem } from "@/lib/contents/places";
import { GET } from "@/app/api/recursos/materiales/[id]/route";

const uid = (n: number) =>
  `90000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const MEETING = uid(1);
type Answer = { data: unknown; error: unknown };
const ok = (data: unknown): Answer => ({ data, error: null });
const fail = (message: string, code = "P0001"): Answer => ({
  data: null,
  error: { message, code },
});

function access(answers: Record<string, Answer>, visible = true) {
  const rpc = vi.fn(async (name: string) => answers[name] ?? ok(null));
  const chain: Record<string, unknown> = {};
  for (const k of ["select", "eq"]) chain[k] = () => chain;
  chain.maybeSingle = async () => ok(visible ? { id: MEETING } : null);
  return {
    value: {
      state: "approved" as const,
      orgId: "org",
      client: { from: () => chain, rpc },
    } as never,
    rpc,
  };
}

const shared = (value: unknown) =>
  ok({ scope: "shared", shared: value, preparation: null });
const load = async (answers: Record<string, Answer>, visible = true) =>
  loadDeskMaterials(access(answers, visible).value, MEETING);

describe("the chosen meeting of «Materiales»", () => {
  it("says why a Setlist cannot be read, never an empty one", async () => {
    const read = await load({ get_repertoire: fail("forbidden", "42501") });
    expect(read?.setlist).toBe("forbidden");
    const broken = await load({ get_repertoire: fail("boom") });
    expect(broken?.setlist).toBe("failed");
  });

  it("tells a Setlist that was not shared from one with no songs", async () => {
    const none = await load({ get_repertoire: shared(null) });
    expect(none?.setlist).toEqual({
      status: "Música todavía no lo compartió",
      songs: null,
    });
    const empty = await load({
      get_repertoire: shared({
        version: 2,
        sharedAt: "2027-01-01T00:00:00Z",
        items: [],
        playlist: null,
      }),
    });
    expect(empty?.setlist).toEqual({
      status: "Compartido · versión 2",
      songs: [],
    });
  });

  it("does not ask for Multimedia without the permission", async () => {
    const a = access({ can_open_material: ok(false) });
    const read = await loadDeskMaterials(a.value, MEETING);
    expect(read?.multimedia).toBeNull();
    expect(a.rpc.mock.calls.map(([name]) => name)).not.toContain(
      "get_material",
    );
  });

  it("says so when the Multimedia permission cannot be read", async () => {
    const read = await load({ can_open_material: fail("boom") });
    expect(read?.multimedia).toBe("failed");
  });

  it("offers no Multimedia when the material itself is refused", async () => {
    const read = await load({
      can_open_material: ok(true),
      get_material: fail("forbidden", "42501"),
    });
    expect(read?.multimedia).toBeNull();
  });

  it("says a material read failed, and what else could not be read", async () => {
    const failed = await load({
      can_open_material: ok(true),
      get_material: fail("boom"),
    });
    expect(failed?.multimedia).toBe("failed");
    const partial = await load({
      can_open_material: ok(true),
      get_material: ok({ locked: false, blocks: [] }),
      list_block_links: fail("boom"),
      get_message_slides: fail("boom"),
    });
    expect(partial?.multimedia).toEqual({
      activities: [],
      missing: ["los enlaces", "las diapositivas"],
    });
  });

  it("lists each activity with its state, notes and links", async () => {
    const block = uid(2);
    const read = await load({
      can_open_material: ok(true),
      get_material: ok({
        locked: false,
        blocks: [
          {
            blockKey: block,
            name: "Anuncios",
            state: "new",
            contentVersion: "a".repeat(32),
            preparedAt: null,
            songs: [],
            notes: [
              { id: uid(3), title: "Nota", lyrics: "", byProduction: false },
            ],
          },
        ],
      }),
      list_block_links: ok([
        {
          id: uid(4),
          blockKey: block,
          area: "multimedia",
          label: "Placas",
          url: "https://example.test/a",
        },
      ]),
      get_message_slides: ok([]),
    });
    expect(read?.multimedia).toMatchObject({
      activities: [
        {
          name: "Anuncios",
          state: "new",
          notes: [{ title: "Nota", missing: true }],
          links: [{ label: "Placas", url: "https://example.test/a" }],
        },
      ],
    });
  });

  it("gives nothing for a meeting the person cannot see", async () => {
    expect(await load({}, false)).toBeNull();
  });

  it("refuses an unapproved reader and a bad id", async () => {
    const call = (id: string) =>
      GET(new Request("http://x"), { params: Promise.resolve({ id }) });
    m.access.mockResolvedValue({ state: "anonymous" });
    expect((await call(MEETING)).status).toBe(401);
    m.access.mockResolvedValue({ state: "approved" });
    expect((await call("no")).status).toBe(400);
  });

  it("opens on the meeting in the address, else the next, else the last", () => {
    const next = [{ id: "a" }, { id: "b" }];
    const past = [{ id: "c" }];
    expect(chosenMeeting("c", next, past)).toBe("c");
    expect(chosenMeeting("zzz", next, past)).toBe("a");
    expect(chosenMeeting(null, [], past)).toBe("c");
    expect(chosenMeeting(null, [], [])).toBeNull();
  });
});

describe("the chosen item of «Contenidos»", () => {
  it("drops the year of a near date, so the line stays short", () => {
    expect(deskDay("2027-01-03", "2026-12-31")).toBe("Dom 03/01");
    expect(deskDay("2025-01-05", "2026-12-31")).toBe("Dom 05/01/2025");
  });

  it("previews only an image the app stores", () => {
    expect(previewPath("r1", "org/x.png")).toBe("/recursos/r1");
    expect(previewPath("r1", "org/x.pdf")).toBeNull();
    expect(previewPath("r1", null)).toBeNull();
  });

  it("lists where it is used by date, with the activity", () => {
    const meetings = [
      { id: "m2", title: "Segunda", date: "2027-01-10" },
      { id: "m1", title: "Primera", date: "2027-01-03" },
    ];
    const blocks = new Map([
      ["b1", { meetingId: "m1", name: "Anuncios" }],
      ["b2", { meetingId: "m2", name: "Bienvenida" }],
    ]);
    const links = [
      { block_id: "b2", resource_id: "r" },
      { block_id: "b1", resource_id: "r" },
      { block_id: "b1", resource_id: "r" },
      { block_id: "gone", resource_id: "r" },
    ];
    expect(
      placesByItem(links, "resource_id", blocks, meetings).get("r"),
    ).toEqual([
      {
        meetingId: "m1",
        title: "Primera",
        date: "2027-01-03",
        activity: "Anuncios",
      },
      {
        meetingId: "m2",
        title: "Segunda",
        date: "2027-01-10",
        activity: "Bienvenida",
      },
    ]);
  });
});
