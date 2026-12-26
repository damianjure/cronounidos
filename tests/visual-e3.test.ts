import { resolveDesignTokens } from "./helpers/css-rules";
import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: vi.fn() }));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});

import { AssignmentCard } from "@/components/inicio/assignment-card";
import { emphasisKicker } from "@/lib/home-emphasis";
import type { ParticipationMeeting } from "@/lib/home-participation";
import { readAppCss } from "./helpers/app-css";

// Visual improvements, stage E3: Inicio (option 1 with rule 11).
const css = readAppCss();
const rule = (selector: string) => {
  const at = css.indexOf(`\n${selector} {`);
  return at < 0 ? "" : css.slice(at, css.indexOf("}", at));
};

const meeting = (over: Partial<ParticipationMeeting> = {}) =>
  ({
    id: "m1",
    title: "Domingo completo",
    date: "2026-12-13",
    startsAt: "2026-12-13T13:00:00.000Z",
    post: "Multimedia",
    pending: true,
    status: "pending",
    ...over,
  }) as ParticipationMeeting;

describe("emphasis kicker: when the next meeting is", () => {
  const now = new Date("2026-12-11T15:00:00.000Z");
  it("says today, tomorrow or in N days, counted in Buenos Aires", () => {
    expect(emphasisKicker("2026-12-11", now)).toBe("Tu próxima reunión · hoy");
    expect(emphasisKicker("2026-12-12", now)).toBe(
      "Tu próxima reunión · mañana",
    );
    expect(emphasisKicker("2026-12-13", now)).toBe(
      "Tu próxima reunión · en 2 días",
    );
  });
  it("says the answer is missing instead of calling it the next meeting", () => {
    expect(emphasisKicker("2026-12-13", now, true)).toBe(
      "Te falta responder · en 2 días",
    );
  });
  it("uses Buenos Aires' day, not UTC's, late at night", () => {
    // 01:30 UTC on the 12th is still the 11th, 22:30, in Buenos Aires.
    const late = new Date("2026-12-12T01:30:00.000Z");
    expect(emphasisKicker("2026-12-12", late)).toBe(
      "Tu próxima reunión · mañana",
    );
  });
});

describe("option 1: the emphasis card on Inicio", () => {
  const kicker = "Tu próxima reunión · en 2 días";
  it("shows kicker, title, when and «Te toca», and links to Responder when the rows are unknown", () => {
    const html = renderToStaticMarkup(
      h(AssignmentCard, {
        assignment: meeting(),
        inline: null,
        emphasis: { kicker },
      }),
    );
    expect(html).toContain(`<p class="home-next-kicker">${kicker}</p>`);
    expect(html).toContain('<h2 id="next-step-title">Domingo completo</h2>');
    expect(html).toMatch(/class="emphasis-when"[^>]*>[^<]*13\/12/);
    expect(html).toMatch(
      /class="emphasis-turn"[\s\S]*Te toca[\s\S]*Multimedia/,
    );
    expect(html).not.toContain("date-tile");
    expect(html).toContain(">Responder<");
    expect(html).not.toContain(">Confirmar<");
    expect(html).not.toContain(">No puedo<");
    expect(html).not.toContain("Ver programa");
  });
  it("once answered, offers «Ver programa» instead of the answer", () => {
    const html = renderToStaticMarkup(
      h(AssignmentCard, {
        assignment: meeting({ pending: false, status: "confirmed" }),
        inline: null,
        emphasis: { kicker },
        answered: true,
      }),
    );
    expect(html).toMatch(
      /href="\/cronograma\/m1\/ver\?volver=inicio"[^>]*>Ver programa/,
    );
    expect(html).not.toContain("Confirmar");
    expect(html).not.toContain("No puedo");
  });
  it("without emphasis (the meeting's «Te toca») it is a compact row", () => {
    const html = renderToStaticMarkup(
      h(AssignmentCard, {
        assignment: meeting(),
        inline: { personId: "p1", expected: [] },
        volver: "aqui",
      }),
    );
    // Inside the meeting the title is not repeated as a heading: it is on top.
    expect(html).not.toContain('<h3 id="next-step-title">Domingo completo');
    expect(html).toContain(
      '<strong id="next-step-title">Te toca Multimedia · ',
    );
    expect(html).not.toContain("home-next-kicker");
  });
});

describe("rule 11 on Inicio: section titles", () => {
  it("are 18/800 in sentence case with the action on the right", () => {
    const title = rule(".vista-inicio .inicio-group-title");
    expect(title).toMatch(/font-size:\s*var\(--text-section\)/);
    expect(title).toMatch(/font-weight:\s*var\(--weight-heavy\)/);
    expect(title).toMatch(/text-transform:\s*none/);
    expect(title).toMatch(/color:\s*var\(--text\)/);
    expect(title).toMatch(/justify-content:\s*space-between/);
  });
  it("the «Te toca» line spans the whole card at 1280 too", () => {
    expect(rule(".emphasis-turn")).toMatch(/max-width:\s*none/);
  });
  it("the emphasis card's time uses tabular numbers", () => {
    expect(rule(".emphasis-when")).toMatch(
      /font-variant-numeric:\s*tabular-nums/,
    );
  });
});

describe("the design audit knows the approved heavy weight", () => {
  it("accepts 800 (--weight-heavy) for titles", () => {
    const rules = readFileSync("scripts/lib/auditar-diseno-reglas.mjs", "utf8");
    expect(rules).toMatch(/\[400, 600, 700, 800\]/);
  });
});

describe("measured on the local stack (E3)", () => {
  it("«Ver las N» keeps a 44 px touch target without growing the title", () => {
    const link = rule(".vista-inicio .inicio-group-title .title-action");
    expect(link).toMatch(/min-height:\s*44px/);
    expect(resolveDesignTokens(link)).toMatch(
      /margin-block:\s*calc\(-1 \* 12px\)/,
    );
  });
  it("«Te piden una respuesta» titles its card with an h2, like option 1", () => {
    const card = readFileSync(
      "src/components/inicio/response-card.tsx",
      "utf8",
    );
    expect(card).toContain("<h2>{label}</h2>");
  });
});

describe("the emphasis card's label is visible (E3)", () => {
  it("undoes the screen-reader-only kicker, in uppercase", () => {
    const kicker = rule(".vista-inicio .emphasis-card > .home-next-kicker");
    expect(kicker).toMatch(/position:\s*static/);
    expect(kicker).toMatch(/clip:\s*auto/);
    expect(kicker).toMatch(/text-transform:\s*uppercase/);
  });
});
