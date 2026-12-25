import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MeetingHeading } from "@/components/meeting/meeting-heading";
import { MeetingEditor } from "@/components/editor/meeting-editor";
import { demoEditor } from "@/lib/editor/demo";
import { editorSaveState } from "@/lib/editor/presentation";
import { clockAfter, seriesLabel } from "@/lib/meeting-title";

// The meeting's card on phones (option B, «Ficha», approved 25/12/2026):
// DESIGN.md › Estándar de pantalla.
const m = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/components/use-mobile-layout", () => ({
  useMobileLayout: () => true,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const text = (html: string) =>
  html.replace(/<[^>]*>/g, "").replaceAll("\u00a0", " ");
const nav = {
  title: "Domingo completo",
  date: "2026-12-27",
  time: "10:00",
  status: "published",
  published: true,
  liveRunning: false,
};
const facts = { durationSeconds: 8220, series: "Raíces N.º 1" };
const heading = (props: Record<string, unknown> = {}) =>
  renderToStaticMarkup(h(MeetingHeading, { nav, facts, ...props }));

describe("the card of MeetingHeading", () => {
  it("has the tile with weekday, day and month, then title, hours, series and state", () => {
    const html = heading();
    expect(html).toContain("meeting-card");
    expect(html).toContain(
      '<span class="date-tile" aria-hidden="true"><span>dom</span><strong>27</strong><span>dic</span></span>',
    );
    expect(text(html)).toContain(
      "Domingo completoDom 27/12 · 10:00–12:17 · Raíces N.º 1Publicada",
    );
  });
  it("leaves out what could not be read, and the tile without a date", () => {
    expect(text(heading({ facts: undefined }))).toContain(
      "Dom 27/12 · 10:00Publicada",
    );
    const undated = heading({ nav: { ...nav, date: "", time: "" } });
    expect(undated).not.toContain("date-tile");
    expect(text(undated)).toBe("Domingo completoRaíces N.º 1Publicada");
  });
});

describe("the hours and the series", () => {
  it("adds the length to the start and wraps at midnight", () => {
    expect(clockAfter("10:00", 8220)).toBe("12:17");
    expect(clockAfter("23:30", 3600)).toBe("00:30");
    expect(clockAfter("", 3600)).toBeNull();
    expect(clockAfter("10:00", 0)).toBeNull();
  });
  it("names the series with its number only when it has one", () => {
    expect(seriesLabel({ title: "Raíces", number: 1 })).toBe("Raíces N.º 1");
    expect(seriesLabel({ title: "Raíces", number: null })).toBe("Raíces");
    expect(seriesLabel(null)).toBeNull();
  });
});

describe("loadMeetingFacts", () => {
  beforeEach(() => vi.resetModules());
  const client = (tables: Record<string, unknown>) => ({
    from: (table: string) => {
      const answer = tables[table];
      const query: Record<string, unknown> = {
        maybeSingle: async () => answer,
        then: (done: (value: unknown) => void) => done(answer),
      };
      for (const step of ["select", "eq"]) query[step] = () => query;
      return query;
    },
  });
  const load = async (tables: Record<string, unknown>) => {
    m.access.mockResolvedValue({ state: "approved", client: client(tables) });
    const { loadMeetingFacts } = await import("@/lib/meeting-facts");
    return loadMeetingFacts("a");
  };
  const meetings = {
    data: {
      series_id: "s",
      series_number: 1,
      published_revision_id: "p",
      draft_revision_id: "d",
    },
  };
  it("adds up the program and names the series", async () => {
    expect(
      await load({
        meetings,
        series: { data: { title: "Raíces" } },
        meeting_blocks: {
          data: [{ duration_seconds: 600 }, { duration_seconds: 900 }],
        },
      }),
    ).toEqual({ durationSeconds: 1500, series: "Raíces N.º 1" });
  });
  it("a failed or forbidden read hides the detail and never breaks the screen", async () => {
    expect(
      await load({
        meetings,
        series: { data: null, error: { code: "42501" } },
        meeting_blocks: { data: null, error: { code: "42501" } },
      }),
    ).toEqual({ durationSeconds: null, series: null });
    m.access.mockRejectedValue(new Error("down"));
    vi.resetModules();
    const { loadMeetingFacts } = await import("@/lib/meeting-facts");
    expect(await loadMeetingFacts("a")).toEqual({
      durationSeconds: null,
      series: null,
    });
  });
});

describe("the card of the phone editor", () => {
  const { snapshot, catalog } = demoEditor();
  const draw = (props: Record<string, unknown> = {}) =>
    renderToStaticMarkup(
      h(MeetingEditor, {
        initial: snapshot,
        catalog,
        series: { title: "Raíces", number: 1 },
        tabs: h("nav", { "aria-label": "Secciones de la reunión" }),
        headerNotes: h("p", null, "Aviso suelto"),
        ...props,
      }),
    );
  const published = {
    ...snapshot,
    revisionId: "r",
    publishedRevisionId: "r",
  };
  it("is the same card, with the tabs right after it and the notices below them", () => {
    const html = draw();
    expect(html).toContain(
      "meeting-heading meeting-card editor-mobile-heading",
    );
    expect(html).toContain('class="date-tile"');
    const tabs = html.indexOf("Secciones de la reunión");
    expect(html.indexOf("Raíces N.º 1")).toBeLessThan(tabs);
    expect(html.indexOf("Aviso suelto")).toBeGreaterThan(tabs);
    expect(
      html.indexOf("No tenés permiso para publicar", tabs),
      "nothing pushes the tabs down",
    ).toBe(-1);
    const blocked = draw({ canPublish: false });
    expect(blocked.indexOf("No tenés permiso para publicar")).toBeGreaterThan(
      blocked.indexOf("Secciones de la reunión"),
    );
  });
  it("leaves the duration to the end of the program", () => {
    const html = draw();
    const card = text(
      html.slice(
        html.indexOf("meeting-card"),
        html.indexOf("Secciones de la reunión"),
      ),
    );
    expect(card).toMatch(/· 10:00–\d{2}:\d{2} · Raíces/);
    expect(card).not.toMatch(/\d min/);
    expect(html).toContain("Finalización prevista");
  });
  it("does not print «Guardado», which stays for who listens to the screen", () => {
    expect(draw({ initial: published })).toMatch(
      /class="editor-save-status visually-hidden" role="status" aria-live="polite">Guardado</,
    );
  });
  it("says «En curso» while the live runs", () => {
    expect(draw({ initial: published, live: true })).toContain(
      '<span class="st" data-tone="ok">En curso</span>',
    );
    expect(draw({ initial: published })).toContain(
      '<span class="st" data-tone="ok">Publicada</span>',
    );
  });
});

describe("the state pill of the editor", () => {
  const state = (over: Partial<Parameters<typeof editorSaveState>[0]> = {}) =>
    editorSaveState({
      published: true,
      unpublishedChanges: false,
      busy: false,
      dirty: false,
      ...over,
    });
  it("says how the save goes only while it matters", () => {
    expect(state().pill).toEqual({ tone: "ok", label: "Publicada" });
    expect(state({ busy: true }).pill.label).toBe("Guardando…");
    expect(state({ dirty: true }).pill.label).toBe("Guardando…");
    expect(state({ saveFailed: true }).pill).toEqual({
      tone: "bad",
      label: "No se guardó",
    });
    expect(state({ saveFailed: true, conflict: true }).pill.label).toBe(
      "No se guardó",
    );
  });
  it("keeps «Cambios sin publicar» during the live: it asks for something", () => {
    expect(state({ live: true }).pill.label).toBe("En curso");
    expect(state({ live: true, unpublishedChanges: true }).pill.label).toBe(
      "Cambios sin publicar",
    );
  });
});

describe("the look", () => {
  const css = readFileSync(
    "src/app/styles/19-meeting-card.css",
    "utf8",
  ).replace(/\/\*[\s\S]*?\*\//g, "");
  it("the desktop's phone preview draws the same card as a phone", () => {
    const [, phone, preview] =
      /@media \(max-width: 700px\) \{\n([\s\S]*?)\n\}\n([\s\S]*)$/.exec(css)!;
    const rules = (block: string) =>
      block
        .split("\n")
        .map((line) => line.trim().replace(/^\.shell(\[[^\]]+\])? /, ""))
        .filter(Boolean);
    expect(rules(preview)).toEqual(rules(phone));
  });
});
