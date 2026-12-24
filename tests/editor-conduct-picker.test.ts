import { expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("server-only", () => ({}));
import { emptyBlock } from "@/lib/editor/model";
import { DetailPanel } from "@/components/editor/detail-panel";

// The sheet of an activity whose team has posts (owner, 23/12/2026): people are
// chosen in Personas; here only who leads, one tap away.
const sheet = (lines: { id: string; text: string; vacant: boolean }[]) => {
  const block = {
    ...emptyBlock("Alabanza"),
    teamId: "t1",
    responsibles: [
      { assignmentId: "a1", personId: "p1", teamId: "t1", roleId: null },
    ],
  };
  return renderToStaticMarkup(
    h(DetailPanel, {
      active: block,
      activeFree: false,
      activeHeader: false,
      activeLean: false,
      busy: false,
      catalog: {
        teams: [{ id: "t1", name: "Música" }],
        people: [{ id: "p1", name: "Ana Ficticia" }],
        roles: [],
        songs: [],
        announcements: [],
        messages: [],
        resources: [],
        blockTypes: [],
        meetingTypes: [],
        series: [],
      },
      teamPosts: {
        t1: {
          name: "Música",
          lines,
          missing: 0,
          configure: false,
          canAssign: true,
        },
      },
      detailTab: "personas",
      snapshot: {
        meetingId: "m1",
        metadata: { date: "2027-01-01" },
        blocks: [block],
      },
      unavailable: new Set(),
      converting: null,
      edit: vi.fn(),
    } as unknown as Parameters<typeof DetailPanel>[0]),
  );
};

it("folds the list of people away when the team has posts", () => {
  const html = sheet([{ id: "x", text: "Guitarra · Falta", vacant: true }]);
  expect(html).toMatch(
    /<details class="conduct-picker"><summary>Elegir quién conduce<\/summary><div class="responsible-picker">/,
  );
  // Whoever was already there stays in sight and can be taken out.
  expect(html).toContain("De antes");
  expect(html).toContain('aria-label="Quitar responsable Ana Ficticia"');
});

it("keeps the list in sight for a team without posts", () => {
  const html = sheet([]);
  expect(html).not.toContain("conduct-picker");
  expect(html).toContain('class="responsible-picker"');
});
