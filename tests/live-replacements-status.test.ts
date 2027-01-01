import { expect, it, vi } from "vitest";
import { loadLiveReplacements } from "@/lib/live/replacements";

const uuid = (n: number) =>
  `70000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const meeting = uuid(1);
const music = uuid(2);
const sound = uuid(3);
const guitar = uuid(4);
const drums = uuid(5);
const microphones = uuid(6);

function row(
  position: string,
  team: string,
  status: "needed" | "proposed" | "accepted",
) {
  return { position_id: position, team_id: team, status, manual: false };
}

function position(id: string, role: string) {
  return {
    id,
    role,
    priority: "required",
    index: 1,
    assignment: null,
    history: [],
  };
}

function setup({
  rows = [],
  teams = [],
  closed = false,
  denied = false,
}: {
  rows?: ReturnType<typeof row>[];
  teams?: {
    id: string;
    name: string;
    positions: ReturnType<typeof position>[];
  }[];
  closed?: boolean;
  denied?: boolean;
} = {}) {
  const order = vi.fn().mockResolvedValue({ data: rows, error: null });
  order.mockReturnValueOnce({ order });
  const filter = vi.fn(() => ({ order }));
  const eq = vi.fn(() => ({ in: filter }));
  const select = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ select }));
  const rpc = vi.fn().mockResolvedValue({
    data: {
      meetingId: meeting,
      title: "Ensayo ficticio",
      version: 1,
      closed,
      teams: teams.map((team) => ({
        ...team,
        configure: false,
        roles: [],
        people: [],
      })),
    },
    error: denied ? { code: "42501", message: "Forbidden" } : null,
  });
  const client = { from, rpc } as unknown as Parameters<
    typeof loadLiveReplacements
  >[0];
  return { client, select, eq, filter, order, rpc };
}

it("shows only managed posts, with the latest live request per post", async () => {
  const { client, select, eq, filter, order, rpc } = setup({
    rows: [
      row(guitar, music, "needed"),
      row(drums, music, "proposed"),
      row(guitar, music, "accepted"),
      row(microphones, sound, "accepted"),
    ],
    teams: [
      {
        id: music,
        name: "Música",
        positions: [position(guitar, "Guitarra"), position(drums, "Batería")],
      },
    ],
  });
  expect(await loadLiveReplacements(client, meeting)).toEqual([
    {
      positionId: guitar,
      team: "Música",
      position: "Guitarra #1",
      status: "needed",
      manual: false,
    },
    {
      positionId: drums,
      team: "Música",
      position: "Batería #1",
      status: "proposed",
      manual: false,
    },
  ]);
  expect(rpc).toHaveBeenCalledWith("get_meeting_staffing", {
    p_meeting: meeting,
  });
  expect(select).toHaveBeenCalledWith("team_id,position_id,status,manual");
  expect(eq).toHaveBeenCalledWith("meeting_id", meeting);
  expect(filter).toHaveBeenCalledWith("status", [
    "needed",
    "proposed",
    "accepted",
  ]);
  expect(order).toHaveBeenCalledWith("requested_at", { ascending: false });
});

it("does not expose requests visible to a participant who cannot manage them", async () => {
  const rows = [row(guitar, music, "proposed")];
  for (const denied of [false, true]) {
    const { client } = setup({ rows, denied });
    expect(await loadLiveReplacements(client, meeting)).toEqual([]);
  }
});

it("skips the staffing read with no current requests and hides closed meetings", async () => {
  const empty = setup();
  expect(await loadLiveReplacements(empty.client, meeting)).toEqual([]);
  expect(empty.rpc).not.toHaveBeenCalled();
  const closed = setup({
    rows: [row(guitar, music, "accepted")],
    teams: [
      { id: music, name: "Música", positions: [position(guitar, "Guitarra")] },
    ],
    closed: true,
  });
  expect(await loadLiveReplacements(closed.client, meeting)).toEqual([]);
});

it("distinguishes a failed read from an empty list", async () => {
  const unavailable = setup();
  unavailable.order.mockResolvedValue({
    data: null,
    error: { message: "Network" },
  });
  expect(await loadLiveReplacements(unavailable.client, meeting)).toBeNull();

  const posts = setup({ rows: [row(guitar, music, "needed")] });
  posts.rpc.mockResolvedValue({ data: null, error: { message: "Network" } });
  expect(await loadLiveReplacements(posts.client, meeting)).toBeNull();
});
