import { readFileSync } from "node:fs";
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
import { StageMessage } from "@/components/live/stage-message";
import { liveSnapshot } from "@/lib/live/model";
import { closeWarning } from "@/lib/live/menu";
import { cssValue, resolveDesignTokens } from "./helpers/css-rules";
import { readAppCss } from "./helpers/app-css";

const uid = (n: number) =>
  `50000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const block = (
  n: number,
  name: string,
  status: "pending" | "running" | "finished",
  start: string,
) => ({
  id: uid(n),
  name,
  durationSeconds: 600,
  plannedStart: start,
  actualStart: status === "pending" ? null : start,
  actualEnd: status === "finished" ? start : null,
  status,
});
const snapshot = (
  canOperate: boolean,
  stageMessage: string | null = null,
  canLead = canOperate,
  status: "ready" | "running" = "running",
) =>
  liveSnapshot.parse({
    stageMessage: stageMessage
      ? { id: uid(30), body: stageMessage, at: "2099-11-01T13:04:00Z" }
      : null,
    meetingId: uid(1),
    title: "Encuentro DEMO",
    revisionId: uid(2),
    timezone: "America/Argentina/Buenos_Aires",
    version: 3,
    status,
    canOperate,
    canLead,
    startedAt: "2099-11-01T13:00:00Z",
    closedAt: null,
    activeBlockId: uid(10),
    serverNow: "2099-11-01T13:05:00Z",
    blocks: [
      block(10, "Apertura", "running", "2099-11-01T13:00:00Z"),
      block(11, "Prédica", "pending", "2099-11-01T13:10:00Z"),
    ],
  });
const render = (canOperate: boolean, stageMessage: string | null = null) =>
  renderToStaticMarkup(
    h(LiveConsole, { initial: snapshot(canOperate, stageMessage) }),
  );

it("lays the console out in two columns: now and next on the left, the plan on the right", () => {
  const html = render(true);
  const layout = html.indexOf('class="live-layout"');
  const primary = html.indexOf('class="live-primary"');
  const side = html.indexOf('class="live-side"');
  expect(layout).toBeGreaterThan(-1);
  expect(primary).toBeGreaterThan(layout);
  expect(side).toBeGreaterThan(primary);
  expect(html.indexOf('aria-label="Actividad en curso"')).toBeLessThan(side);
  expect(html.indexOf('aria-label="Próxima actividad"')).toBeLessThan(side);
  expect(html.indexOf('aria-label="Ejecución de actividades"')).toBeGreaterThan(
    side,
  );
});

it("keeps the action bar outside the columns so it stays reachable", () => {
  const html = render(true);
  expect(html.indexOf('aria-label="Acciones en vivo"')).toBeGreaterThan(
    html.indexOf('aria-label="Ejecución de actividades"'),
  );
});

it("marks a reader who cannot operate with a «Solo ver» pill", () => {
  const html = render(false);
  expect(html).toMatch(/<span class="pill live-readonly">Solo ver<\/span>/);
  expect(html).not.toContain("Vista de consulta.");
  // The reason stays available to assistive technology.
  expect(html).toContain("permiso de operación en vivo");
});

it("shows no «Solo ver» pill to who operates", () => {
  expect(render(true)).not.toContain("Solo ver");
});

// 4.4: the message is what the stage must read from far away.
it("gives the stage message its own, larger type instead of the next-activity size", () => {
  const html = renderToStaticMarkup(h(StageMessage, { body: "Estirar 2 min" }));
  expect(html).toMatch(
    /aria-label="Mensaje de la consola"[^>]*><p class="live-tag">Mensaje<\/p><p class="live-stage-message-text">Estirar 2 min<\/p>/,
  );
  const size = (selector: string) => {
    const cap = resolveDesignTokens(
      cssValue(selector, "font-size") ?? "",
    ).match(/^clamp\([^,]+,[^,]+,\s*([\d.]+)rem\)$/);
    expect(cap, selector).not.toBeNull();
    return Number(cap?.[1]);
  };
  expect(size(".live-stage-message-text")).toBeGreaterThan(
    size(".live-stage .live-band > .live-stage-next"),
  );
});

// Review of En vivo, 27/12/2026.
it("shows the stage message above «Ahora», for who watches and who operates", () => {
  for (const canOperate of [false, true]) {
    const html = render(canOperate, "Estirar 2 min");
    const message = html.indexOf("Mensaje en escenario: «Estirar 2 min»");
    expect(message).toBeGreaterThan(-1);
    expect(message).toBeLessThan(
      html.indexOf('aria-label="Actividad en curso"'),
    );
  }
});

it("once closed, the stage message goes after the summary and apart from it", () => {
  const initial = snapshot(false, "Estirar 2 min");
  const html = renderToStaticMarkup(
    h(LiveConsole, {
      initial: {
        ...initial,
        status: "finished",
        activeBlockId: null,
        closedAt: "2099-11-01T13:05:00Z",
      },
    }),
  );
  expect(html.match(/Mensaje en escenario/g)).toHaveLength(1);
  expect(html.indexOf("Mensaje en escenario")).toBeGreaterThan(
    html.indexOf('class="live-columns"'),
  );
  expect(cssValue(".live-columns + .live-stage-message", "margin-top")).toBe(
    "var(--space-4)",
  );
});

it("keeps the console's controls apart from the text", () => {
  expect(cssValue(".live-stage-message", "margin")).toBe("0 0 var(--space-4)");
  expect(cssValue(".live-heading ~ .notice", "margin-bottom")).toBe(
    "var(--space-4)",
  );
  expect(cssValue(".live-band .button", "margin-top")).toBe("var(--space-3)");
  expect(cssValue(".live-meta", "column-gap")).toBe("var(--space-2)");
  expect(cssValue(".main .follow-now .list-action", "min-height")).toBe("44px");
});

// C-01 supersedes A3d: one rhythm verdict, not health plus start offset.
it("shows a single rhythm verdict without a duplicate on-time status", () => {
  const html = render(true);
  expect(html).toContain('aria-label="Ritmo">En hora</p>');
  expect(html).not.toContain('class="live-status"');
});
it("explains running and unstarted rows without empty time slots", () => {
  const html = render(true);
  expect(html).toContain("en curso");
  expect(html).toContain("No iniciada");
  expect(html).not.toContain("Desvío de inicio:");
  expect(html).toContain("Inicio respecto al plan");
});
it("summarizes the real closure without counting unstarted activities", () => {
  const initial = {
    ...snapshot(false),
    status: "finished" as const,
    activeBlockId: null,
    closedAt: "2099-11-01T13:08:00Z",
  };
  initial.blocks[0].status = "finished";
  initial.blocks[0].actualEnd = initial.closedAt;
  const html = renderToStaticMarkup(h(LiveConsole, { initial }));
  expect(html).toContain("Cierre real");
  expect(html).toContain("1 de 2 ejecutadas");
  expect(html).toContain("12 min adelantado");
  expect(html).not.toContain("10 minutos después del cierre");
  expect(html).toContain("No ejecutada");
});
it("R-9: the closed live names who closed the meeting", () => {
  const closed = {
    ...snapshot(true),
    status: "finished" as const,
    activeBlockId: null,
    closedAt: "2099-11-01T13:08:00Z",
    closedBy: "Ana Ficticia",
  };
  const html = renderToStaticMarkup(
    h(LiveConsole, { initial: { ...closed, blocks: closed.blocks } }),
  );
  expect(html).toContain("<dt>Cerró</dt><dd>Ana Ficticia</dd>");
  const anon = renderToStaticMarkup(
    h(LiveConsole, { initial: { ...closed, closedBy: null } }),
  );
  expect(anon).not.toContain("<dt>Cerró</dt>");
});
it("omits zero confirmation categories from the prestart notice", () => {
  const initial = {
    ...snapshot(true, null, true, "ready"),
    confirmations: { pending: 4, unavailable: 0 },
  };
  const html = renderToStaticMarkup(h(LiveConsole, { initial }));
  expect(html).toContain("Antes de empezar: 4 respuestas pendientes");
  expect(html).not.toContain("«No puedo»");
});

it("the stage scales the clock, the title and the status up for a distant reader", () => {
  expect(
    resolveDesignTokens(cssValue(".live-stage-timer", "font-size") ?? ""),
  ).toBe("clamp(3.5rem, min(24vw, 26dvh), 15rem)");
  expect(
    resolveDesignTokens(
      cssValue(".live-stage .live-band > h2.live-stage-now", "font-size") ?? "",
    ),
  ).toBe("clamp(1.75rem, min(8vw, 10dvh), 4.5rem)");
  expect(
    resolveDesignTokens(cssValue(".live-stage-meta", "font-size") ?? ""),
  ).toBe("clamp(1.25rem, 3vw, 1.5rem)");
  expect(cssValue(".live-stage-status", "font-size")).toBe("var(--text-xl)");
  expect(cssValue(".live-stage-status", "font-weight")).toBe(
    "var(--weight-bold)",
  );
});

it("hides start and close from an operator who cannot lead, with a clear note", () => {
  const ready = (lead: boolean) =>
    renderToStaticMarkup(
      h(LiveConsole, { initial: snapshot(true, null, lead, "ready") }),
    );
  expect(ready(true)).toContain("Iniciar reunión");
  const blocked = ready(false);
  expect(blocked).not.toContain("Iniciar reunión");
  expect(blocked).toContain(
    "Solo el Coordinador de reunión o Admin puede iniciar",
  );
  const running = (lead: boolean) =>
    renderToStaticMarkup(
      h(LiveConsole, { initial: snapshot(true, null, lead, "running") }),
    );
  // The close confirmation lives in the ⋮ menu dialog (tests/live-menu.test.ts
  // pins who is offered «Cerrar reunión»); the note stays on screen.
  const noClose = running(false);
  expect(noClose).toContain("puede cerrar la reunión");
  expect(running(true)).not.toContain("puede cerrar la reunión");
});

it("keeps the planned start before the meeting starts, without a running delay", () => {
  const initial = snapshot(false, null, false, "ready");
  initial.activeBlockId = null;
  initial.startedAt = null;
  initial.serverNow = "2099-11-01T13:30:00Z";
  initial.blocks = initial.blocks.map((b) => ({
    ...b,
    status: "pending",
    actualStart: null,
    actualEnd: null,
  }));
  const html = renderToStaticMarkup(h(LiveConsole, { initial }));
  expect(html).toMatch(/Primera actividad · (<!-- -->)?10:00/);
  expect(html).not.toContain(" · demorado ");
});

it("keeps wake lock visible as an accessible icon instead of a second status sentence", () => {
  const html = render(true);
  expect(html).toContain(
    'class="live-awake" role="img" aria-label="Pantalla siempre encendida"',
  );
  expect(html).not.toContain(" · Pantalla activa");
});

it("shows explicit closure only after all activities finish and only to a lead", () => {
  const renderDone = (lead: boolean, operate = true) => {
    const initial = snapshot(operate, null, lead);
    initial.activeBlockId = null;
    initial.blocks = initial.blocks.map((b) => ({
      ...b,
      status: "finished" as const,
      actualEnd: b.plannedStart,
    }));
    return renderToStaticMarkup(h(LiveConsole, { initial }));
  };
  const lead = renderDone(true);
  expect(lead).toContain("Actividades finalizadas. Falta cerrar la reunión");
  expect(lead).toContain(
    'class="button button-primary">Cerrar reunión</summary>',
  );
  expect(lead).toContain("Entiendo que es definitivo");
  expect(lead).not.toContain("Iniciar siguiente actividad");
  expect(lead).not.toContain("aún pendientes");
  expect(lead).not.toContain("live-all-done-note");
  expect(renderDone(false)).toContain(
    "Lo cierra el Coordinador de reunión o Admin",
  );
  expect(renderDone(false)).not.toContain("Cerrar reunión definitivamente");
  expect(renderDone(false, false)).not.toContain(
    "Cerrar reunión definitivamente",
  );
});

// V2 E13 · D3: the reason a meeting is still open must be readable without
// opening «Más acciones», and the title says who can close it.
it("tells a reader who cannot close who does, in the title and outside folded panels", () => {
  const done = snapshot(true, null, false);
  done.activeBlockId = null;
  done.blocks = done.blocks.map((b) => ({
    ...b,
    status: "finished" as const,
    actualEnd: b.plannedStart,
  }));
  const html = renderToStaticMarkup(h(LiveConsole, { initial: done }));
  expect(html).toContain(
    "Actividades finalizadas. Falta que el Coordinador de reunión o Admin cierre la reunión",
  );
  expect(html).toContain('data-testid="live-all-done-note"');
});

it("shows the closing-permission note of an operator who is not a lead outside «Más acciones»", () => {
  const html = renderToStaticMarkup(
    h(LiveConsole, { initial: snapshot(true, null, false) }),
  );
  const note = html.indexOf('data-testid="live-lead-note"');
  const folded = html.indexOf('aria-label="Más acciones"');
  expect(note).toBeGreaterThan(-1);
  expect(note).toBeLessThan(folded);
});

// V2 E13 · S8: before starting, the planned «10:00» must not read as a clock.
it("before starting, the planned time is secondary and the real time stands out", () => {
  const initial = snapshot(false, null, false, "ready");
  initial.activeBlockId = null;
  initial.startedAt = null;
  initial.blocks = initial.blocks.map((b) => ({
    ...b,
    status: "pending",
    actualStart: null,
    actualEnd: null,
  }));
  const html = renderToStaticMarkup(h(LiveConsole, { initial }));
  // Once, next to «Primera actividad»: it used to be repeated below the length.
  expect(html).toMatch(/class="live-tag">Primera actividad · (<!-- -->)?10:00/);
  const card = html.slice(html.indexOf('aria-label="Próxima actividad"'));
  expect(
    card.slice(0, card.indexOf("</section>")).match(/10:00/g),
  ).toHaveLength(1);
  expect(html).not.toContain('class="live-timer"');
  expect(html).toMatch(/class="muted live-clock" data-waiting="true"/);
  expect(cssValue(".live-clock[data-waiting]", "font-size")).toBe(
    "var(--text-xl)",
  );
});

// V2 E13 · S11 (regression guard, already green): the closing text only warns
// that pending activities will go unexecuted while some are actually pending.
it("warns about pending activities at closing only when some are pending", () => {
  const pending = renderToStaticMarkup(
    h(LiveConsole, { initial: snapshot(true, null, true, "running") }),
  );
  // The text now lives in the closing dialog: its builder is what carries it.
  expect(pending).toContain("Siguiente: Prédica");
  expect(closeWarning("Apertura")).toContain("Lo pendiente queda sin hacer");
  expect(closeWarning("Apertura")).toContain("«Apertura»");
  expect(closeWarning(null)).not.toContain("termina ahora");
  // DESIGN.md «Cómo compactar un texto largo»: one sentence up to 100.
  expect(closeWarning("Apertura").length).toBeLessThanOrEqual(100);
});

// The Integrante who runs the live but is not confirmed used to tap «Iniciar
// reunión» and only then be refused, with the reason out of sight.
it("asks whether the person may start and says why not instead of the button", () => {
  const src = readFileSync("src/components/live/live-action-bar.tsx", "utf8");
  // «¿Puedo tomar el control?» se pregunta en vivo y también antes de empezar:
  // lo decide get_live_state.
  const sql = readFileSync(
    "supabase/migrations/20270218120100_live_state_single_read.sql",
    "utf8",
  );
  expect(sql).toMatch(
    /v_operate and v_status in \('running', 'ready'\)[\s\S]*live_can_take_control/,
  );
  expect(
    readFileSync("src/components/live/use-live-sync.ts", "utf8"),
  ).toContain("setCanTake(parts.canTake)");
  expect(src).toMatch(
    /snapshot\.status === "ready" && canTake === false \? \(/,
  );
  expect(src).toContain(
    "Para iniciar tenés que estar confirmado en esta reunión.",
  );
  expect(src).toMatch(/href="\/bandeja\?tab=responder"/);
});

it("opens the first live replacement for someone who can staff the meeting", () => {
  const html = renderToStaticMarkup(
    h(LiveConsole, { initial: snapshot(false), canStaffMeeting: true }),
  );
  expect(html).toContain("Pedir reemplazo");
  expect(html).toContain(
    `/cronograma/${uid(1)}/personas?reemplazos=1#reemplazos`,
  );
  expect(render(false)).not.toContain("Pedir reemplazo");
});

it("shows the three replacement states and opens management from the console", () => {
  const html = renderToStaticMarkup(
    h(LiveConsole, {
      initial: snapshot(false),
      canStaffMeeting: true,
      initialReplacements: (["needed", "proposed", "accepted"] as const).map(
        (status, index) => ({
          positionId: uid(100 + index),
          team: "Sonido",
          position: `Consola #${index + 1}`,
          status,
          manual: false,
        }),
      ),
    }),
  );
  expect(html.indexOf('aria-label="Reemplazos"')).toBeLessThan(
    html.indexOf('aria-label="Ejecución de actividades"'),
  );
  expect(html).toContain("Necesita reemplazo");
  expect(html).toContain("Propuesta pendiente");
  expect(html).toContain("Reemplazo aceptado");
  expect(html).toContain(
    `/cronograma/${uid(1)}/personas?reemplazos=1#reemplazos`,
  );
  expect(render(false)).not.toContain('aria-label="Reemplazos"');
});

it("warns when the first replacement read fails without offering management", () => {
  const html = renderToStaticMarkup(
    h(LiveConsole, {
      initial: snapshot(false),
      initialReplacements: null,
    }),
  );
  expect(html).toContain("No se pudieron consultar los reemplazos.");
  expect(html).not.toContain("Gestionar en Personas");
});

it("keeps current replacement states readable during an interruption", () => {
  const html = renderToStaticMarkup(
    h(LiveConsole, {
      initial: { ...snapshot(true), status: "interrupted" },
      initialReplacements: [
        {
          positionId: uid(100),
          team: "Sonido",
          position: "Consola #1",
          status: "proposed",
          manual: false,
        },
      ],
    }),
  );
  expect(html).toContain("Propuesta pendiente");
  expect(html).not.toContain("Gestionar en Personas");
});

// Plan UI/UX tanda 4 (17/12/2026).
it("keeps «Siguiente» in the sticky bar at the bottom, within thumb reach", () => {
  const html = render(true);
  expect(html.indexOf('aria-label="Acciones en vivo"')).toBeGreaterThan(
    html.indexOf('aria-label="Ejecución de actividades"'),
  );
  const css = readAppCss();
  expect(css).toMatch(
    /\.live-actionbar \{ position:sticky; bottom:calc\(var\(--bottom-nav-h\)/,
  );
});
it("draws «Después» as closed lines, one per activity", () => {
  const html = renderToStaticMarkup(
    h(LiveConsole, {
      initial: liveSnapshot.parse({
        ...snapshot(true),
        blocks: [
          block(10, "Apertura", "running", "2099-11-01T13:00:00Z"),
          block(11, "Prédica", "pending", "2099-11-01T13:10:00Z"),
          block(12, "Ofrenda", "pending", "2099-11-01T13:20:00Z"),
        ],
      }),
    }),
  );
  const after = html.match(
    /<section class="live-after-list"[\s\S]*?<\/section>/,
  )![0];
  // One line for each activity to come: its time and name in sight, the rest
  // under it, closed.
  const lines = after.match(/<details[^>]*>/g)!;
  expect(lines).toHaveLength(1);
  expect(lines[0]).toContain("live-band live-line");
  expect(lines[0]).not.toContain("open");
  expect(after.split("</summary>")[0]).toContain("Ofrenda");
  expect(html).toMatch(/Después · 1 actividad/);
});
it("moves «Vista escenario» into «Más» for who operates, and keeps the button for readers", () => {
  expect(render(true)).not.toContain("live-stage-open");
  expect(render(false)).toContain("live-stage-open");
});

it("offers the substitute only to who may choose one", () => {
  const ready = (canLead: boolean) =>
    renderToStaticMarkup(
      h(LiveConsole, {
        initial: {
          ...snapshot(true, null, canLead, "ready"),
          canStartClose: true,
          startedAt: null,
          activeBlockId: null,
        },
      }),
    );
  expect(ready(true)).toContain("Suplente del control (opcional)");
  // May start and close, but the server refuses the list to them.
  expect(ready(false)).not.toContain("Suplente del control");
});
