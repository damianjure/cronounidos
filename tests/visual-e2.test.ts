import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EmptyState } from "@/components/empty-state";
import { SkeletonTapList } from "@/components/page-skeleton";
import { readAppCss } from "./helpers/app-css";

// Visual improvements, stage E2, option 14 (docs/PLAN-MEJORAS-VISUALES.md).
const css = readAppCss();
const rule = (selector: string) => {
  const at = css.indexOf(`\n${selector} {`);
  return at < 0 ? "" : css.slice(at, css.indexOf("}", at));
};

describe("empty state with icon, hint and action", () => {
  it("draws a default icon in a soft circle when none is given", () => {
    const html = renderToStaticMarkup(h(EmptyState, { title: "Sin avisos" }));
    expect(html).toMatch(/<span class="empty-icon"[^>]*><svg/);
    expect(html).toContain("empty-state");
  });
  it("uses the screen's own icon instead of the default", () => {
    const html = renderToStaticMarkup(
      h(EmptyState, {
        title: "Sin avisos",
        icon: h("svg", { "data-own": "1" }),
      }),
    );
    expect(html).toContain('data-own="1"');
    expect(html.match(/<svg/g)).toHaveLength(1);
  });
  it("is centered, with an 18/800 title, a 14 hint and no dashed box", () => {
    const box = rule(".empty.empty-state");
    expect(box).toMatch(/flex-direction:\s*column/);
    expect(box).toMatch(/text-align:\s*center/);
    expect(box).toMatch(/border:\s*0/);
    expect(
      rule(
        ".empty-state > h2,\n.empty h2,\n.empty h3,\n.panel.empty > h3:first-child",
      ),
    ).toMatch(/font-weight:\s*var\(--weight-heavy\)/);
    expect(rule(".empty-icon")).toMatch(/background:\s*var\(--wash\)/);
  });
});

describe("skeleton with the shape of the real rows", () => {
  it("mirrors a tap list row: date tile and two lines", () => {
    const html = renderToStaticMarkup(h(SkeletonTapList, { rows: 2 }));
    expect(html.match(/class="tap-row"/g)).toHaveLength(2);
    expect(html.match(/skeleton-date/g)).toHaveLength(2);
    expect(rule(".skeleton-date")).toMatch(/width:\s*48px/);
    expect(rule(".skeleton-date")).toMatch(/height:\s*52px/);
  });
  it("Inicio loads with the emphasis card and date rows, not plain panels", () => {
    const loading = readFileSync(
      "src/app/(interno)/inicio/loading.tsx",
      "utf8",
    );
    expect(loading).toContain("SkeletonTapList");
    expect(loading).toContain("skeleton-card");
  });
});

describe("Mi servicio: an empty «Próximas» says what to do next", () => {
  it("offers marking availability, and the past list stays without action", async () => {
    const { ServiceDates } = await import("@/components/mi-servicio/dates");
    const next = renderToStaticMarkup(
      h(ServiceDates, {
        title: "Próximas",
        dates: [],
        empty: "No tenés fechas próximas",
        emptyHint: "Cuando te asignen, aparecen acá.",
        emptyAction: {
          href: "/mi-servicio?tab=disponibilidad",
          label: "Marcar días que puedo",
        },
      }),
    );
    expect(next).toContain("Cuando te asignen, aparecen acá.");
    expect(next).toMatch(
      /href="\/mi-servicio\?tab=disponibilidad"[^>]*>Marcar días que puedo/,
    );
    const past = renderToStaticMarkup(
      h(ServiceDates, {
        title: "Pasadas",
        dates: [],
        empty: "No tenés fechas pasadas confirmadas",
      }),
    );
    expect(past).not.toContain("<a");
  });
  it("opens each meeting remembering that it came from Mi servicio", async () => {
    const { ServiceDates } = await import("@/components/mi-servicio/dates");
    const html = renderToStaticMarkup(
      h(ServiceDates, {
        title: "Próximas",
        dates: [
          {
            id: "m1",
            title: "Culto ficticio",
            date: "2099-01-04",
            status: "confirmed",
          },
        ],
        empty: "No tenés fechas próximas",
      } as never),
    );
    expect(html).toContain('href="/cronograma/m1/ver?volver=mi-servicio"');
  });
  it("an empty list keeps its heading, so «Pasadas» never floats untitled", async () => {
    const { ServiceDates } = await import("@/components/mi-servicio/dates");
    const past = renderToStaticMarkup(
      h(ServiceDates, {
        title: "Pasadas",
        dates: [],
        empty: "No tenés fechas pasadas confirmadas",
      }),
    );
    expect(past).toMatch(
      /^<section[^>]*><h2 class="section-heading">Pasadas<\/h2><section class="empty empty-state"/,
    );
  });
  it("the first heading under the tabs sits 16 below them, not 32", () => {
    expect(
      rule(".main > .section-tabs + section > .section-heading:first-child"),
    ).toMatch(/margin-top:\s*var\(--space-4\)/);
  });
  it("the page wires the action to the availability tab", () => {
    const page = readFileSync("src/app/(interno)/mi-servicio/page.tsx", "utf8");
    expect(page).toContain('label: "Marcar días que puedo"');
  });
});

describe("measured gaps inside a view wrapper", () => {
  it("the meeting people screen keeps 16 around the moment tabs", () => {
    expect(css).toMatch(
      /\.vista-personas-reunion > \.page-heading:has\(\+ \.reunion-moments\)[^{]*\{\s*margin-bottom:\s*0/,
    );
    expect(css).toMatch(
      /\.vista-personas-reunion > \.page-heading \+ \.reunion-moments[^{]*\{\s*margin-block:\s*var\(--space-4\)/,
    );
  });
});

describe("pre-existing audit findings 7, 8 and 9 (07/12/2026)", () => {
  const src = (p: string) => readFileSync(p, "utf8");
  it("a meeting with no participants says so with the empty state", () => {
    const file = src("src/components/meeting/personas-participants.tsx");
    expect(file).toMatch(/<EmptyState\s+title="Todavía no hay participantes"/);
    expect(file).not.toContain('<p className="muted">Todavía no hay');
  });
  it("a person with no account says so with the empty state", () => {
    const file = src("src/app/(interno)/personas/[id]/page.tsx");
    expect(file).toMatch(/<EmptyState[\s\S]*?title="Sin cuenta vinculada"/);
    expect(file).not.toContain('<p className="muted">Sin cuenta vinculada');
  });
  it("Mi servicio's pending queries link sits inside a paragraph", () => {
    const file = src("src/app/(interno)/mi-servicio/page.tsx");
    expect(file).toMatch(
      /<h2 id="service-pending-title">Te falta<\/h2>\s*<p>\s*<Link href=\{queriesHref\}>/,
    );
  });
});

describe("audit findings 3-5: section titles on the meeting people screen", () => {
  it("are 18/800 section headings in sentence case, not 14 px kickers", () => {
    const at = css.indexOf(
      "\n.main .vista-personas-reunion h2.reunion-kicker {",
    );
    expect(at).toBeGreaterThan(-1);
    const body = css.slice(at, css.indexOf("}", at));
    expect(body).toMatch(/font-size:\s*var\(--text-section\)/);
    expect(body).toMatch(/font-weight:\s*var\(--weight-heavy\)/);
    expect(body).toMatch(/text-transform:\s*none/);
    expect(body).toMatch(/color:\s*var\(--text\)/);
  });
});
