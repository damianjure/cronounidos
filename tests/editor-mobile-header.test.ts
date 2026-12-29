import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { MeetingEditor } from "@/components/editor/meeting-editor";
import { demoEditor } from "@/lib/editor/demo";
import { cssValue } from "./helpers/css-rules";

vi.mock("server-only", () => ({}));
vi.mock("@/components/use-mobile-layout", () => ({
  useMobileLayout: () => true,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const { snapshot, catalog } = demoEditor();
const draw = (props: Record<string, unknown> = {}) =>
  renderToStaticMarkup(
    h(MeetingEditor, {
      initial: snapshot,
      catalog,
      backLink: h("a", { href: "/cronograma" }, "Reuniones"),
      series: { title: "Raíces", number: null },
      tabs: h("nav", { "aria-label": "Secciones de la reunión" }),
      ...props,
    }),
  );
const header = (html: string) =>
  html.match(/<div class="[^"]*editor-mobile-heading">[\s\S]*?<\/section>/)![0];

it("puts the back link, «Publicar» and then «···» in one header row above the title", () => {
  const html = draw();
  const row = header(html);
  expect(row).toContain("Reuniones");
  expect(row).toContain('aria-label="Más acciones"');
  expect(row).toContain("Duplicar reunión");
  expect(row).toContain("Publicar</button>");
  expect(row.indexOf("Publicar</button>")).toBeLessThan(
    row.indexOf('aria-label="Más acciones"'),
  );
  expect(html.indexOf('aria-label="Más acciones"')).toBeLessThan(
    html.indexOf("<h1"),
  );
  expect(html.indexOf("<h1")).toBeLessThan(html.indexOf("Raíces"));
});

it("has no fixed action bar, and «Publicar» is the only filled button", () => {
  const html = draw({ demo: true });
  expect(html).not.toContain("editor-actionbar");
  // Header and save state: what is on screen above the tabs. Lower down the
  // markup also holds closed sheets and desktop-only controls.
  const top = html.slice(0, html.indexOf("Secciones de la reunión"));
  const filled = top.match(/<button[^>]*button-primary[^>]*>[^<]*/g) ?? [];
  expect(filled).toHaveLength(1);
  expect(filled[0]).toContain("Simular publicación");
});

it("says the save state under the title, announced, before the tabs", () => {
  const html = draw();
  const state = html.indexOf('role="status" aria-live="polite">Guardado<');
  expect(state).toBeGreaterThan(html.indexOf("<h1"));
  expect(state).toBeLessThan(html.indexOf("Secciones de la reunión"));
  expect(html).not.toContain("editor-mobile-chip");
});

it("«Datos de la reunión» goes closed under the heading, above coverage and activities", () => {
  const html = draw({ statusLine: h("p", null, "Todo cubierto") });
  const data = html.indexOf('<details class="panel editor-metadata"><summary>');
  expect(html.split("Datos de la reunión")).toHaveLength(2);
  expect(data).toBeGreaterThan(html.indexOf("Secciones de la reunión"));
  expect(data).toBeLessThan(html.indexOf("Todo cubierto"));
  expect(html.indexOf("Todo cubierto")).toBeLessThan(
    html.indexOf("editor-timeline"),
  );
});

it("offers no template to who may not keep them (Integrante de Coordinación)", () => {
  const html = draw({ canSaveTemplate: false });
  expect(html).not.toContain("Guardar como plantilla</button>");
  expect(html).not.toContain("sheet-plantilla");
  expect(header(html)).toContain("Duplicar reunión");
});

it("keeps the template form in its own sheet, one row in «···»", () => {
  const html = draw({ canSaveTemplate: true });
  const row = header(html);
  expect(row).toContain("Guardar como plantilla</button>");
  expect(row).not.toContain("<form");
  expect(row).not.toContain("Nombre de la plantilla");
  const sheet = html.match(
    /<dialog[^>]*id="sheet-plantilla"[\s\S]*?<\/dialog>/,
  )![0];
  expect(sheet).toContain("Nombre de la plantilla");
  expect(sheet).toContain('name="meetingId"');
  expect(sheet).toContain('minLength="2"');
});

it("leaves no empty slot for who cannot publish", () => {
  const html = draw({ canPublish: false });
  const row = header(html);
  expect(row).toContain('aria-label="Más acciones"');
  expect(row).not.toContain("Publicar</button>");
  expect(html).toContain("No tenés permiso para publicar");
});

it("says why publishing is blocked next to the state", () => {
  const html = draw({ initial: { ...snapshot, blocks: [] } });
  expect(header(html)).toContain('aria-describedby="publish-reason"');
  expect(html).toContain('id="publish-reason"');
});

it("«Faltan N responsables» is a plain link row, not a card", () => {
  expect(cssValue(".editor-to-complete", "border")).toBe("0");
  expect(cssValue(".editor-to-complete", "background")).toBe("transparent");
  expect(cssValue(".editor-to-complete", "color")).toBe("var(--status-yellow)");
  expect(cssValue(".editor-to-complete", "min-height")).toBe("44px");
});
