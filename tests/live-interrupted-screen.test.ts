import { expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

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
import { liveSnapshot } from "@/lib/live/model";
import { cssValue } from "./helpers/css-rules";

// Whoever only watches has to know that the meeting stopped, on the console and
// on the stage view, with the words «En vivo» of the meeting already uses.
const uid = (n: number) =>
  `50000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const snapshot = (
  status: "running" | "interrupted",
  canOperate = false,
  active = true,
) =>
  liveSnapshot.parse({
    meetingId: uid(1),
    title: "Encuentro DEMO",
    revisionId: uid(2),
    timezone: "America/Argentina/Buenos_Aires",
    version: 3,
    status,
    canOperate,
    canLead: canOperate,
    startedAt: "2026-11-01T13:00:00Z",
    interruptedAt: status === "interrupted" ? "2026-11-01T13:04:00Z" : null,
    closedAt: null,
    activeBlockId: active ? uid(10) : null,
    serverNow: "2026-11-01T13:05:00Z",
    blocks: [
      {
        id: uid(10),
        name: "Apertura",
        durationSeconds: 600,
        plannedStart: "2026-11-01T13:00:00Z",
        actualStart: "2026-11-01T13:00:00Z",
        actualEnd: active ? null : "2026-11-01T13:04:00Z",
        status: active ? "running" : "finished",
      },
      {
        id: uid(11),
        name: "Prédica",
        durationSeconds: 600,
        plannedStart: "2026-11-01T13:10:00Z",
        actualStart: null,
        actualEnd: null,
        status: "pending",
      },
    ],
  });
const render = (...args: Parameters<typeof snapshot>) =>
  renderToStaticMarkup(h(LiveConsole, { initial: snapshot(...args) }));
const cards = (html: string) =>
  [
    ...html.matchAll(/<section class="live-band live-now"[\s\S]*?<\/section>/g),
  ].map((m) => m[0]);

for (const [who, canOperate] of [
  ["only watches", false],
  ["operates", true],
] as const)
  for (const active of [true, false])
    it(`tells whoever ${who} that the meeting is interrupted (${active ? "with" : "without"} an open activity)`, () => {
      const html = render("interrupted", canOperate, active);
      const shown = cards(html);
      expect(shown.length).toBeGreaterThan(0);
      for (const card of shown) {
        expect(card).toContain(">Interrumpida<");
        expect(card).toContain("La reunión está interrumpida");
        expect(card).not.toContain("Ahora");
        expect(card).not.toContain("Tiempo restante");
      }
      expect(html).not.toMatch(/>(Sigue|Prepararse)|termina \d/);
      expect(html).not.toContain("Sin actividades pendientes");
    });

it("says it once, and what is kept has air above it", () => {
  const html = render("interrupted", true);
  expect(html).toContain(
    "Las actividades realizadas y sus tiempos se conservan.",
  );
  expect(html).not.toContain("Reunión interrumpida");
  expect(cssValue(".live-kept", "margin-top")).toBe("var(--space-4)");
});

it("a running meeting reads as before", () => {
  const html = render("running");
  for (const card of cards(html)) {
    expect(card).toContain("Ahora");
    expect(card).toContain("Apertura");
    expect(card).not.toContain("Interrumpida");
  }
  expect(html).toContain("Prédica");
});

it("«Cerrar reunión» opens inside the card and leaves «…» its own height", () => {
  expect(cssValue(".live-actionbar > details", "min-width")).toBe("0");
  expect(cssValue(".live-actionbar:has(> details[open])", "align-items")).toBe(
    "flex-start",
  );
  expect(cssValue(".live-actionbar > details > .button", "white-space")).toBe(
    "normal",
  );
});
