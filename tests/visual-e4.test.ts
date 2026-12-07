// Visual improvements E4, option 6 (approved 07/12/2026): one row of tabs in
// the meeting, filters as chips. Owner: «Sí, ocultarlas» — En vivo and Cierre
// only show when they have something to show.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: vi.fn() }));

import { MeetingMoments } from "@/components/meeting/meeting-nav";
import {
  meetingTabMoments,
  visibleMoments,
  type MeetingNav,
} from "@/lib/meeting-nav";

const id = "11111111-1111-4111-8111-111111111111";
const today = "2026-12-07";
const base: MeetingNav = {
  title: "Culto del domingo",
  date: "2026-12-13",
  status: "published",
  published: true,
  canPlan: false,
  canEdit: false,
  canShare: false,
  canStaff: false,
  teams: [],
};
const planner: MeetingNav = {
  ...base,
  canPlan: true,
  canEdit: true,
  canShare: true,
  canStaff: true,
};
const row = (html: string) =>
  html.match(
    /<nav[^>]*aria-label="Secciones de la reunión"[^>]*>(.*?)<\/nav>/,
  )?.[1] ?? "";
const labels = (html: string) =>
  [...row(html).matchAll(/<a [^>]*>(.*?)<\/a>/g)].map((x) =>
    x[1].replace(/<[^>]*>/g, ""),
  );

describe("E4 · which of En vivo and Cierre the row shows", () => {
  it("a draft shows neither, even to whoever plans", () => {
    const draft = { ...planner, status: "draft", published: false };
    expect(meetingTabMoments(draft, today)).toEqual([]);
  });
  it("En vivo shows once published; Cierre waits for the meeting day", () => {
    expect(meetingTabMoments(planner, today)).toEqual(["envivo"]);
    expect(meetingTabMoments({ ...planner, date: today }, today)).toEqual([
      "envivo",
      "cierre",
    ]);
  });
  it("a member keeps Cierre for a finished meeting only", () => {
    expect(meetingTabMoments({ ...base, date: today }, today)).toEqual([
      "envivo",
    ]);
    expect(meetingTabMoments({ ...base, status: "finished" }, today)).toEqual([
      "envivo",
      "cierre",
    ]);
  });
  it("a cancelled meeting shows neither", () => {
    expect(
      meetingTabMoments({ ...planner, status: "cancelled" }, today),
    ).toEqual([]);
  });
  it("access to the pages does not change: visibleMoments is the same", () => {
    expect(
      visibleMoments({ ...planner, status: "draft", published: false }),
    ).toEqual(["preparar", "envivo", "cierre"]);
  });
});

describe("E4 · one row of tabs", () => {
  it("Programa, Personas, Música, Material, En vivo and Cierre in one row", () => {
    const html = renderToStaticMarkup(
      h(MeetingMoments, {
        id,
        nav: { ...planner, date: today },
        moment: "preparar",
        sub: "programa",
        contents: ["musica", "material"],
        today,
      }),
    );
    expect(labels(html)).toEqual([
      "Programa",
      "Personas",
      "Música",
      "Material",
      "En vivo",
      "Cierre",
    ]);
    expect(html).not.toContain("reunion-sub");
    expect(html).not.toContain("Momentos de la reunión");
    expect(row(html)).toMatch(
      new RegExp(`aria-current="page" href="/cronograma/${id}"`),
    );
  });
  it("the screen you are on is always marked, even if the row would hide it", () => {
    const draft = { ...planner, status: "draft", published: false };
    const html = renderToStaticMarkup(
      h(MeetingMoments, { id, nav: draft, moment: "cierre", today }),
    );
    expect(labels(html)).toEqual(["Programa", "Personas", "Cierre"]);
    expect(row(html)).toMatch(
      new RegExp(`aria-current="page" href="/cronograma/${id}/cierre"`),
    );
  });
});

describe("E4 · filters as chips", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  it("the Personas filters use the chip style, not buttons", () => {
    for (const file of [
      "src/components/meeting/personas-summary.tsx",
      "src/components/meeting/personas-confirmations.tsx",
    ]) {
      const source = readFileSync(file, "utf8");
      expect(source).toContain('className="filter-chips"');
      expect(source).not.toContain('className="schedule-periods"');
    }
    expect(css).toMatch(/\.filter-chips a\[aria-current="page"\]/);
  });
});

describe("E4 · measured spacing", () => {
  it("«Te toca» sits 16 px under the meeting title, like the tabs", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).toMatch(
      /\.main > \.page-heading:has\(\+ \.home-step\) \{ margin-bottom: var\(--space-4\); \}/,
    );
  });
});

describe("E4 · the row fits at 360 px", () => {
  it("tabs do not shrink and keep the narrow padding of the old moments row", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).toContain(".reunion-tabs a { flex: 1 0 auto; }");
    expect(css).not.toMatch(
      /\.reunion-tabs a \{ flex: 1 0 auto; padding-inline/,
    );
  });
});
