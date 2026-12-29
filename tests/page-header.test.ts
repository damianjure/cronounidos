import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { MeetingHeading } from "@/components/meeting/meeting-heading";
import { OverflowMenu } from "@/components/overflow-menu";
import { cssValue } from "./helpers/css-rules";
import { readAppCss } from "./helpers/app-css";
import { DETAIL_PANEL_FILES, EDITOR_FILES } from "./helpers/editor-sources";

vi.mock("server-only", () => ({}));

// DESIGN.md › Estándar de pantalla, rules 1 (page header) and 2 («···»).
const css = readAppCss();
const block = css.slice(
  css.indexOf("Page header and «···» menu"),
  css.indexOf("\n/* ", css.indexOf(".page-heading .button:has(.action-word)")),
);

it("«···» is one component, named «Más acciones», 44 × 44 with radius 8 and a border", () => {
  const html = renderToStaticMarkup(h(OverflowMenu, null, "x"));
  expect(html).toContain('class="overflow-menu more-menu"');
  expect(html).toContain('aria-label="Más acciones"');
  const trigger = ".overflow-menu.more-menu > summary";
  expect(cssValue(trigger, "width")).toBe("var(--size-touch)");
  expect(cssValue(trigger, "height")).toBe("var(--size-touch)");
  expect(cssValue(trigger, "border-radius")).toBe("var(--radius-sm)");
  expect(cssValue(trigger, "border")).toBe("1px solid var(--control)");
});

it("no screen writes its own «···» trigger", () => {
  for (const path of [
    "src/components/meeting/meeting-heading.tsx",
    "src/components/meeting/meeting-nav.tsx",
    "src/app/(interno)/cronograma/[id]/ver/consultation.tsx",
    ...EDITOR_FILES,
    ...DETAIL_PANEL_FILES,
  ])
    expect(readFileSync(path, "utf8"), path).not.toContain("<MenuIcon");
});

it("a detail header is one row (back, actions) with the title below", () => {
  const html = renderToStaticMarkup(
    h(MeetingHeading, {
      nav: {
        title: "Domingo",
        date: "2026-12-13",
        time: "10:00",
        status: "published",
        published: true,
        liveRunning: false,
      },
      back: h("a", { className: "back-link", href: "/x" }, "Reuniones"),
      actions: "Editar",
    }),
  );
  expect(html).toMatch(
    /^<div class="page-heading page-heading-detail meeting-heading meeting-card"><a class="back-link"[^>]*>Reuniones<\/a><div class="page-heading-actions">Editar<\/div><div class="page-heading-title"><div><h1>/,
  );
});

it("an action word that does not fit leaves the icon and keeps the name; the font stays", () => {
  expect(block).toMatch(
    /@media \(max-width: 30rem\) \{[\s\S]*?\.page-heading \.action-word \{[^}]*clip-path: inset\(50%\)/,
  );
  expect(block).not.toMatch(/\.action-word \{[^}]*display: none/);
  expect(block).not.toContain("font-size");
});
