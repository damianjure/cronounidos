import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({ access: vi.fn(), nav: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("@/components/meeting/meeting-nav", () => ({ MeetingNav: () => null }));
vi.mock("@/lib/meeting-nav", async (original) => ({
  ...(await original<typeof import("@/lib/meeting-nav")>()),
  loadMeetingNav: m.nav,
}));
import Cierre from "../src/app/(interno)/cronograma/[id]/cierre/page";

const id = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
const uuid = (n: number) => `10000000-0000-4000-8000-00000000000${n}`;
const live = {
  meetingId: id,
  revisionId: uuid(2),
  title: "Reunión dominical",
  timezone: "UTC",
  version: 9,
  canOperate: false,
  status: "finished",
  startedAt: "2026-11-22T13:00:00Z",
  closedAt: "2026-11-22T14:15:00Z",
  activeBlockId: null,
  serverNow: "2026-11-22T14:20:00Z",
  blocks: [
    {
      id: uuid(4),
      name: "Alabanza",
      durationSeconds: 900,
      plannedStart: "2026-11-22T13:08:00Z",
      actualStart: "2026-11-22T13:08:00Z",
      actualEnd: "2026-11-22T13:29:00Z",
      status: "finished",
    },
  ],
};
const note = (n: number, meetingId: string | null, extra = {}) => ({
  id: uuid(n),
  body: `Revisar el micrófono ${n}`,
  createdAt: "2026-11-22T14:00:00Z",
  author: "Ana",
  mine: false,
  meetingId,
  meetingTitle: null,
  teams: ["Sonido"],
  withMentions: false,
  replyCount: 0,
  unread: false,
  archived: false,
  ...extra,
});
const nav = {
  title: "Reunión dominical · 22 de noviembre",
  date: "2026-11-22",
  status: "finished",
  published: true,
  canPlan: false,
  canEdit: false,
  canShare: false,
  canStaff: false,
  teams: [],
};
const loaded = (data: typeof nav) => ({ kind: "loaded", data });
const page = async () =>
  renderToStaticMarkup(await Cierre({ params: Promise.resolve({ id }) }));
beforeEach(() => {
  vi.resetAllMocks();
  m.nav.mockResolvedValue(loaded(nav));
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockImplementation(async (name: string) =>
    name === "get_live_snapshot"
      ? { data: live, error: null }
      : {
          data: [
            note(5, id),
            note(6, other),
            note(7, id, { archived: true }),
            note(8, null),
          ],
          error: null,
        },
  );
});

it("a finished meeting opens with the recap: real time, activities, what ran over and the open notes", async () => {
  const html = await page();
  expect(html).toContain("Domingo 22 · Reunión dominical");
  expect(html).toContain("1 h 15");
  expect(html).toContain("duración real · plan 15 min");
  expect(html).toContain("1/1");
  expect(html).toContain("Se pasó de tiempo");
  expect(html).toContain("Alabanza");
  expect(html).toContain("+6 min");
  expect(html).toContain("Para el próximo domingo");
  // Only the open notes of this meeting.
  expect(html).toContain("Revisar el micrófono 5");
  expect(html).not.toContain("Revisar el micrófono 6");
  expect(html).not.toContain("Revisar el micrófono 7");
  expect(html).not.toContain("Revisar el micrófono 8");
  // Without names there is no «Servidores» tile.
  expect(html).not.toContain("Servidores");
  expect(html).toContain(`/cronograma/${id}/participacion`);
});

it("keeps only the links when the live state cannot be read", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "get_live_snapshot"
      ? { data: null, error: { message: "Forbidden" } }
      : { data: [], error: null },
  );
  const html = await page();
  expect(html).not.toContain("duración real");
  expect(html).toContain(`/cronograma/${id}/participacion`);
});

it("does not draw a recap before the meeting is finished", async () => {
  m.nav.mockResolvedValue(
    loaded({ ...nav, status: "published", canPlan: true }),
  );
  const html = await page();
  expect(html).not.toContain("duración real");
  expect(m.rpc).not.toHaveBeenCalled();
});
