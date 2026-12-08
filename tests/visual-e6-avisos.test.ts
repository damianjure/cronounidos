import { readFileSync } from "node:fs";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/app/(interno)/avisos/actions", () => ({
  decideSwapFromNotice: vi.fn(),
  markAllNoticesRead: vi.fn(),
  requestSwapFromNotice: vi.fn(),
  respondFromNotice: vi.fn(),
}));
vi.mock("@/components/ui/use-back-dismiss", () => ({
  useBackDismiss: () => undefined,
}));

const { NoticeInbox } = await import("@/components/notice-inbox");
const { groupRowsByDay } = await import("@/lib/action-history");

// E6 · option 5: the notices that only inform go in one surface, cut by day
// («Hoy · 2 nuevos», «Ayer», then the date), with the hour at the right and
// only the unread ones in bold.
const meeting = "10000000-0000-4000-8000-000000000001";
const id = (i: number) =>
  `40000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
const notice = (i: number, created_at: string, read: boolean) => ({
  notice: {
    id: id(i),
    kind: "schedule_changed" as const,
    assignment_id: null,
    meeting_id: meeting,
    payload_json: { title: `Reunión ${i}`, date: "2026-12-13", time: "10:00" },
    created_at,
    read_at: read ? created_at : null,
  },
  current: undefined,
  newest: true,
  lane: "row" as const,
});

const render = async (items: ReturnType<typeof notice>[]) => {
  const { prelude } = await prerender(
    createElement(NoticeInbox, {
      items,
      filter: "todos",
      unread: items.filter((i) => !i.notice.read_at).length,
      userId: id(99),
      candidates: new Map(),
      pending: new Map(),
    } as never),
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};

beforeEach(() => {
  vi.useFakeTimers();
  // 07/12/2026 15:00 in Buenos Aires (UTC-3).
  vi.setSystemTime(new Date("2026-12-07T18:00:00Z"));
});
afterEach(() => vi.useRealTimers());

describe("groupRowsByDay", () => {
  it("cuts any list by the Argentine day, newest first, keeping the order", () => {
    const groups = groupRowsByDay(
      [
        { at: "2026-12-07T17:00:00Z" },
        { at: "2026-12-07T12:00:00Z" },
        { at: "2026-12-06T20:00:00Z" },
        { at: "2026-12-03T20:00:00Z" },
      ],
      (row) => row.at,
      Date.parse("2026-12-07T18:00:00Z"),
    );
    expect(groups.map((g) => [g.label, g.rows.length])).toEqual([
      ["Hoy", 2],
      ["Ayer", 1],
      [groups[2].label, 1],
    ]);
    expect(groups[2].label).toMatch(/3 de diciembre/);
  });
});

describe("Avisos · grouped by day", () => {
  it("puts a day title over each group and counts the new ones of that day", async () => {
    const html = await render([
      notice(1, "2026-12-07T17:00:00Z", false),
      notice(2, "2026-12-07T13:00:00Z", false),
      notice(3, "2026-12-06T20:00:00Z", true),
    ]);
    expect(html).toMatch(/<h3 class="notice-day">Hoy · 2 nuevos<\/h3>/);
    expect(html).toMatch(/<h3 class="notice-day">Ayer<\/h3>/);
    // One surface per day, never one card per notice.
    expect(html.split('class="tap-list"').length - 1).toBe(2);
  });

  it("says «1 nuevo» in singular", async () => {
    const html = await render([notice(1, "2026-12-07T17:00:00Z", false)]);
    expect(html).toContain("Hoy · 1 nuevo<");
  });

  it("shows only the hour, first in the detail line, instead of the full date", async () => {
    const html = await render([notice(1, "2026-12-07T17:00:00Z", true)]);
    expect(html).toMatch(
      /<small><time class="notice-when" dateTime="2026-12-07T17:00:00Z">14:00<\/time>/,
    );
  });

  it("keeps the unread mark in text for screen readers", async () => {
    const html = await render([notice(1, "2026-12-07T17:00:00Z", false)]);
    expect(html).toContain("Sin leer: ");
  });

  it("writes only the unread titles in bold", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).toContain(
      ".notice-group .tap-row-text > strong { font-weight: var(--weight-regular); }",
    );
    expect(css).toContain(
      ".notice-group .tap-row-text > strong:has(> .visually-hidden) { font-weight: var(--weight-heavy); }",
    );
  });
});
