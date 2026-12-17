// En vivo review 09/12/2026 (owner decision, measured at 360 px): header with
// «HH:MM · termina HH:MM · En línea», «Vista escenario» with text, the clock
// «quedan 7:59 de 8 min», a voice in «Sigue» only when someone is assigned,
// «Después» aligned with the cards, «Soltar el control» in the ⋮, the stage
// offset as «+27 min» / «−5 min» and 16 px between sections.
import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/live/use-wake-lock", () => ({
  useWakeLock: (enabled: boolean) => enabled,
}));
vi.mock("@/lib/supabase/browser", () => ({ browserClient: () => null }));
vi.mock("@/lib/live-actions", () => ({
  operateLive: vi.fn(),
  readLive: vi.fn(),
  loadLiveControl: vi.fn(),
  changeLiveControl: vi.fn(),
  listLiveCandidates: vi.fn(),
}));
import { LiveConsole } from "@/components/live/live-console";
import { liveMenu } from "@/lib/live/menu";
import {
  songLeadLabel,
  stageOffsetLabel,
  timerCaption,
} from "@/lib/live/presentation";
import { liveSnapshot } from "@/lib/live/model";
import { cssValue } from "./helpers/css-rules";

const uid = (n: number) =>
  `51000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const block = (
  n: number,
  name: string,
  status: "pending" | "running",
  start: string,
) => ({
  id: uid(n),
  name,
  durationSeconds: 600,
  plannedStart: start,
  actualStart: status === "pending" ? null : start,
  actualEnd: null,
  status,
});
const initial = liveSnapshot.parse({
  stageMessage: null,
  meetingId: uid(1),
  title: "Encuentro DEMO",
  revisionId: uid(2),
  timezone: "America/Argentina/Buenos_Aires",
  version: 3,
  status: "running",
  canOperate: true,
  canLead: true,
  startedAt: "2099-11-01T13:00:00Z",
  closedAt: null,
  activeBlockId: uid(10),
  serverNow: "2099-11-01T13:05:00Z",
  blocks: [
    block(10, "Apertura", "running", "2099-11-01T13:00:00Z"),
    block(11, "Prédica", "pending", "2099-11-01T13:10:00Z"),
  ],
});
const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const source = readFileSync("src/components/live/live-console.tsx", "utf8");
const mobile = /max-width:\s*1023px/;

it("1. the header meta line reads «HH:MM · termina HH:MM» with the sync state", () => {
  const html = renderToStaticMarkup(h(LiveConsole, { initial }));
  expect(html).toContain('class="live-meta"');
  expect(text(html)).toMatch(/\d{2}:\d{2} · termina \d{2}:\d{2}/);
  expect(text(html)).not.toContain("Fin estimado");
  expect(html).toContain("live-sync");
  // Who operates opens it from «Más»; who only reads keeps the labelled button.
  expect(html).not.toContain("live-stage-open");
  expect(
    renderToStaticMarkup(
      h(LiveConsole, { initial: { ...initial, canOperate: false } }),
    ),
  ).toContain("Vista escenario");
  // The label is no longer visually hidden at phone width, and the line does
  // not break in the middle of a phrase.
  expect(cssValue(".live-stage-open-label", "clip-path", mobile)).toBe(
    undefined,
  );
  expect(cssValue(".live-meta p", "white-space")).toBe("nowrap");
});

it("2. 16 px between the heading, the layout and the control panel", () => {
  expect(cssValue(".live-heading", "margin-bottom", mobile)).toBe(
    "var(--space-4)",
  );
  expect(cssValue(".live-control-panel", "margin-block")).toBe(
    "0 var(--space-4)",
  );
});

it("2b. who has the control comes before the program, so an offer is seen in time", () => {
  const program = source.indexOf('className="live-layout"');
  for (const notice of [
    "notice live-control-panel",
    "notice live-control-offer",
    "notice live-control-lost",
  ]) {
    expect(source).toContain(notice);
    expect(source.indexOf(notice)).toBeLessThan(program);
  }
});

it("3. the clock sub-line says «quedan 7:59 de 8 min»", () => {
  const base = {
    online: true,
    overtime: false,
    remainingSeconds: 479,
    overtimeSeconds: 0,
    planSeconds: 480,
    elapsedSeconds: 1,
  };
  expect(timerCaption(base)).toBe("quedan 7:59 de 8 min · transcurrido 00:01");
  expect(timerCaption({ ...base, online: false })).toBe(
    "estimado 7:59 de 8 min · transcurrido 00:01",
  );
  expect(
    timerCaption({
      ...base,
      overtime: true,
      overtimeSeconds: 80,
      elapsedSeconds: 560,
    }),
  ).toBe("pasado 1:20 de 8 min · transcurrido 09:20");
  const html = renderToStaticMarkup(h(LiveConsole, { initial }));
  expect(text(html)).not.toMatch(/quedan · plan/);
  expect(text(html)).toMatch(/quedan \d+:\d{2} de 10 min/);
});

it("4. «Sigue» names a voice only when someone is assigned, never «Sin voz»", () => {
  expect(songLeadLabel({ hasLead: false, leadName: null })).toBeNull();
  expect(songLeadLabel({ hasLead: null, leadName: null })).toBeNull();
  expect(songLeadLabel({ hasLead: true, leadName: null })).toBe("Voz asignada");
  expect(songLeadLabel({ hasLead: true, leadName: "Carla D." })).toBe(
    "Carla D.",
  );
  expect(source).not.toContain("Sin voz");
});

it("5. «Después» lines up with the card padding", () => {
  expect(cssValue(".live-after-list", "padding-inline")).toBe(
    "calc(var(--space-4) + 2px)",
  );
});

it("6. «Soltar el control» lives in the ⋮, not in a notice at the bottom", () => {
  const base = {
    canLead: false,
    holdsControl: true,
    canRequestInterruption: false,
    canClose: false,
    running: true,
    allDone: false,
  };
  expect(liveMenu(base).more).toContain("release");
  expect(liveMenu({ ...base, holdsControl: false }).more).not.toContain(
    "release",
  );
  expect(liveMenu({ ...base, running: false }).more).not.toContain("release");
  expect(source).not.toContain("Tenés el control del vivo.");
  expect(source).toMatch(
    /action === "release"[\s\S]{0,80}changeControl\("release"\)/,
  );
  const menuSource = readFileSync(
    "src/components/live/live-actions-menu.tsx",
    "utf8",
  );
  expect(menuSource).toContain("Soltar el control");
});

it("7. the stage offset is «+27 min» / «−5 min» with the long text kept for readers", () => {
  expect(stageOffsetLabel(-27 * 60)).toEqual({
    short: "+27 min",
    full: "27 min adelantado",
  });
  expect(stageOffsetLabel(5 * 60)).toEqual({
    short: "−5 min",
    full: "5 min demorado",
  });
  expect(stageOffsetLabel(10)).toEqual({ short: "En hora", full: "En hora" });
  expect(source).toContain("stageOffsetLabel");
});

it("8. the follower screen leaves 16 px between its sections", () => {
  expect(cssValue(".follow-now", "margin-bottom")).toBe("var(--space-4)");
  expect(cssValue(".follow-program", "margin-bottom")).toBe("var(--space-4)");
});

it("9. a narrow action bar shows «»» instead of «Siguiente:», keeping the accessible name", () => {
  const html = renderToStaticMarkup(h(LiveConsole, { initial }));
  expect(html).toContain('aria-label="Siguiente: Prédica"');
  expect(html).toContain("live-next-word");
  expect(html).toContain("live-next-mark");
  expect(html).toContain("live-next-name");
  const narrow = /max-width:\s*400px/;
  expect(cssValue(".live-next-word", "display", narrow)).toBe("none");
  expect(cssValue(".live-next-mark", "display", narrow)).toBe("inline");
  expect(cssValue(".live-next-mark", "display")).toBe("none");
  expect(cssValue(".live-next-name", "text-overflow")).toBe("ellipsis");
});

// Seen at 360 px on 09/12/2026 after the review.
describe("live review follow-ups", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  const console_ = readFileSync("src/components/live/live-console.tsx", "utf8");
  it("the » mark keeps a space before the activity name", () => {
    expect(css).toMatch(/\.live-next-mark\s*\{[^}]*margin-inline-end/);
  });
  it("the Next button itself carries «Siguiente: …» as its name", () => {
    expect(console_).toMatch(/aria-label=\{\s*nextAria\s*\}/);
  });
  it("the stage «Sigue/Prepararse» pill wraps instead of overflowing", () => {
    expect(css).toMatch(
      /\.live-stage \.live-next \.live-tag\s*\{[^}]*white-space:\s*normal/,
    );
  });
  it("a file link wraps «· abre en otra pestaña» as a whole", () => {
    expect(css).toMatch(/\.live-file\s*\{[^}]*flex-wrap:\s*wrap/);
  });
});

// Owner, 09/12/2026: overtime «AHORA» must read well, «en 0 min» says «ya»,
// and «Prepararse» is a box, not a pill.
describe("live overtime and prepare", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  const tokens = readFileSync("src/app/tokens.css", "utf8");
  const console_ = readFileSync("src/components/live/live-console.tsx", "utf8");
  it("overtime «AHORA» uses its own text color on the red tag", () => {
    expect(tokens.match(/--live-over-tag-fg:/g)?.length).toBe(2);
    expect(css).toMatch(
      /\.live-now\[data-overtime\] \.live-tag\s*\{[^}]*color:\s*var\(--live-over-tag-fg\)/,
    );
  });
  it("the next activity that starts now says «ya», never «en 0 min»", () => {
    expect(console_).toMatch(/startsInSeconds\s*<\s*1\s*\?\s*" · ya"/);
  });
  it("«Prepararse» is a box with small corners, not a pill", () => {
    expect(css).toMatch(
      /\.live-next\[data-prepare\] \.live-tag\s*\{[^}]*border-radius:\s*var\(--radius-sm\)/,
    );
  });
});

// Owner, 09/12/2026: running late shows red on the stage pill, never green.
describe("stage pill color", () => {
  it("is «late» when the start is a minute or more behind", async () => {
    const { stageRhythmState } = await import("@/lib/live/presentation");
    expect(stageRhythmState(12_600, false, "ok")).toBe("late");
    expect(stageRhythmState(30, false, "ok")).toBe("ok");
    expect(stageRhythmState(-1_620, false, "last-quarter")).toBe(
      "last-quarter",
    );
    expect(stageRhythmState(12_600, true, "overtime")).toBe("overtime");
  });
  it("the stage pill uses it", () => {
    const src = readFileSync("src/components/live/live-console.tsx", "utf8");
    expect(src).toMatch(/data-state=\{\s*stageRhythmState\(/);
  });
});

it("8. «Cerrar reunión» goes alone and in red; «Control» labels the rest; the stage pill may wrap", () => {
  const menuSource = readFileSync(
    "src/components/live/live-actions-menu.tsx",
    "utf8",
  );
  expect(menuSource).toContain(
    "<DropdownMenuLabel>Control</DropdownMenuLabel>",
  );
  expect(menuSource).toMatch(/closing[\s\S]{0,120}item\("close"\)/);
  expect(menuSource).toContain("menu-item-danger");
  const css = readFileSync("src/app/globals.css", "utf8");
  expect(css).toMatch(/\.menu-item-danger \{ color:var\(--danger\); \}/);
  expect(css).toMatch(/\.live-stage-head \{[^}]*flex-wrap: wrap;/);
});
