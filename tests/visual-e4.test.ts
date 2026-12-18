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
    expect(meetingTabMoments(draft)).toEqual([]);
  });
  it("En vivo shows once published; Cierre waits until the meeting started live or ended", () => {
    expect(meetingTabMoments(planner)).toEqual(["envivo"]);
    // The meeting day alone is not enough any more (tanda 7, D1 A).
    expect(meetingTabMoments({ ...planner, date: today })).toEqual(["envivo"]);
    expect(meetingTabMoments({ ...planner, liveStarted: true })).toEqual([
      "envivo",
      "cierre",
    ]);
    expect(meetingTabMoments({ ...planner, status: "finished" })).toEqual([
      "envivo",
      "cierre",
    ]);
  });
  it("a member keeps Cierre for a finished meeting only", () => {
    expect(meetingTabMoments({ ...base, liveStarted: true })).toEqual([
      "envivo",
    ]);
    expect(meetingTabMoments({ ...base, status: "finished" })).toEqual([
      "envivo",
      "cierre",
    ]);
  });
  it("a cancelled meeting shows neither", () => {
    expect(meetingTabMoments({ ...planner, status: "cancelled" })).toEqual([]);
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
        nav: { ...planner, liveStarted: true },
        moment: "preparar",
        sub: "programa",
        contents: ["musica", "material"],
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
      h(MeetingMoments, { id, nav: draft, moment: "cierre" }),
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
  it("«Te toca» sits 12 px under the meeting title", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).toMatch(
      /\.main > \.page-heading:has\(\+ \.home-step\),\s*\.vista-personas-reunion > \.page-heading:has\(\+ \.home-step\) \{ margin-bottom: var\(--space-3\); \}/,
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

// Option 2 (approved 07/12/2026): one meeting header for every screen.
describe("E4 · option 2, the meeting header", () => {
  const draw = async (nav: MeetingNav, actions?: string) => {
    const { MeetingHeading } =
      await import("@/components/meeting/meeting-heading");
    return renderToStaticMarkup(
      h(MeetingHeading, {
        nav,
        actions: actions ? h("a", { href: "/x" }, actions) : undefined,
      }),
    );
  };
  it("title, then «Dom 13/12 · 10:00» in tabular numbers and the state with a dot", async () => {
    const html = await draw({ ...base, time: "10:00" });
    expect(html).toContain("<h1>Culto del domingo</h1>");
    expect(html).toMatch(/class="meeting-meta"/);
    expect(html.replace(/<[^>]*>/g, "")).toContain("Dom 13/12 · 10:00");
    expect(html).toMatch(
      /class="meeting-state" data-tone="ok"><span class="state-dot" aria-hidden="true"><\/span>Publicada/,
    );
  });
  it("says Borrador, Finalizada or Cancelada with their tone", async () => {
    const draft = await draw({ ...base, status: "draft", published: false });
    expect(draft).toMatch(/data-tone="neutral">.*Borrador/);
    expect(await draw({ ...base, status: "finished" })).toMatch(
      /data-tone="neutral">.*Finalizada/,
    );
    expect(await draw({ ...base, status: "cancelled" })).toMatch(
      /data-tone="bad">.*Cancelada/,
    );
  });
  it("without a time it shows only the day; actions sit in the same row", async () => {
    const html = await draw({ ...base, time: "" }, "Editar");
    expect(html.replace(/<[^>]*>/g, "")).not.toContain("·  ·");
    expect(html).toMatch(
      /class="meeting-heading-actions"><a href="\/x">Editar<\/a><\/div>/,
    );
  });
  it("the screens use it: Ver, Personas, En vivo and Cierre", () => {
    // La consulta (Ver) vive en consultation.tsx; page.tsx solo la envuelve.
    for (const page of ["ver", "personas", "en-vivo", "cierre"]) {
      const source = readFileSync(
        `src/app/(interno)/cronograma/[id]/${page}/${page === "ver" ? "consultation" : "page"}.tsx`,
        "utf8",
      );
      expect(source, page).toContain("<MeetingHeading");
    }
  });
  it("title at 28/800 (owner, 12/12/2026: «28», replaces the 30 of 07/12/2026) and numbers that do not jump", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    const tokens = readFileSync("src/app/tokens.css", "utf8");
    expect(tokens).toMatch(/--text-title: 1\.75rem;/);
    expect(css).toMatch(
      /\.meeting-heading h1 \{[^}]*font-size: var\(--text-title\);[^}]*font-weight: var\(--weight-heavy\);/,
    );
    expect(css).toMatch(/\.meeting-meta \{[^}]*tabular-nums/);
  });
});
