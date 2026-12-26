// En vivo console labels: header meta line, clock sub-line, who leads a song,
// the stage offset, the Next button's accessible name and the stage pill state.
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
import {
  songLeadLabel,
  stageOffsetLabel,
  stageRhythmState,
  timerCaption,
} from "@/lib/live/presentation";
import { liveSnapshot } from "@/lib/live/model";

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

it("the header meta line reads «HH:MM · termina HH:MM» with the sync state", () => {
  const html = renderToStaticMarkup(h(LiveConsole, { initial }));
  expect(html).toContain('class="live-meta"');
  expect(text(html)).toMatch(/\d{2}:\d{2} · termina \d{2}:\d{2}/);
  expect(text(html)).not.toContain("Fin estimado");
  expect(html).toContain("live-sync");
  // Who operates opens the stage view from «Más»; who only reads keeps the
  // labelled button.
  expect(html).not.toContain("live-stage-open");
  expect(
    renderToStaticMarkup(
      h(LiveConsole, { initial: { ...initial, canOperate: false } }),
    ),
  ).toContain("Vista escenario");
});

it("the clock sub-line says «quedan 7:59 de 8 min»", () => {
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

it("«Sigue» names a voice only when someone is assigned, never «Sin voz»", () => {
  expect(songLeadLabel({ hasLead: false, leadName: null })).toBeNull();
  expect(songLeadLabel({ hasLead: null, leadName: null })).toBeNull();
  expect(songLeadLabel({ hasLead: true, leadName: null })).toBe("Voz asignada");
  expect(songLeadLabel({ hasLead: true, leadName: "Carla D." })).toBe(
    "Carla D.",
  );
});

it("the stage offset is «+27 min» / «−5 min» with the long text kept for readers", () => {
  expect(stageOffsetLabel(-27 * 60)).toEqual({
    short: "+27 min",
    full: "27 min adelantado",
  });
  expect(stageOffsetLabel(5 * 60)).toEqual({
    short: "−5 min",
    full: "5 min demorado",
  });
  expect(stageOffsetLabel(10)).toEqual({ short: "En hora", full: "En hora" });
});

it("a narrow action bar keeps «Siguiente: …» as the button's accessible name", () => {
  const html = renderToStaticMarkup(h(LiveConsole, { initial }));
  expect(html).toContain('aria-label="Siguiente: Prédica"');
});

describe("stage pill color", () => {
  it("is «late» when the start is a minute or more behind, never green", () => {
    expect(stageRhythmState(12_600, false, "ok")).toBe("late");
    expect(stageRhythmState(30, false, "ok")).toBe("ok");
    expect(stageRhythmState(-1_620, false, "last-quarter")).toBe(
      "last-quarter",
    );
    expect(stageRhythmState(12_600, true, "overtime")).toBe("overtime");
  });
});

// 22/12/2026: on a phone the closed console has no «Reunión» nor bottom bar.
describe("from the closed console to Cierre", () => {
  const cierre = `href="/cronograma/${uid(1)}/cierre"`;
  it("offers «Ir al cierre» once the meeting is closed", () => {
    const closed = liveSnapshot.parse({
      ...initial,
      status: "finished",
      activeBlockId: null,
      closedAt: "2099-11-01T14:00:00Z",
    });
    const html = renderToStaticMarkup(h(LiveConsole, { initial: closed }));
    // Drawn as the primary button: `.button` alone has no fill nor border.
    expect(html).toContain(`class="button button-primary" ${cierre}`);
    expect(text(html)).toContain("Ir al cierre");
  });
  it("does not offer it while the meeting runs", () => {
    expect(renderToStaticMarkup(h(LiveConsole, { initial }))).not.toContain(
      cierre,
    );
  });
});
