import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { MeetingViews } from "@/components/meeting-views";

// DECISIONS 30/12/2026: «Lista · Calendario · Cobertura», iguales en las tres.
const render = (
  current: "lista" | "calendario" | "cobertura",
  { month, coverage = true }: { month?: string; coverage?: boolean } = {},
) =>
  renderToStaticMarkup(
    createElement(MeetingViews, { current, month, coverage }),
  );
const labels = (html: string) =>
  [...html.matchAll(/<a [^>]*>([^<]*)<\/a>/g)].map((match) => match[1]);

it("offers the same three views in the same order, marking the current one", () => {
  for (const [current, path] of [
    ["lista", "cronograma"],
    ["calendario", "calendario"],
    ["cobertura", "cobertura"],
  ] as const) {
    const html = render(current);
    expect(html).toContain('aria-label="Vista de reuniones"');
    expect(labels(html)).toEqual(["Lista", "Calendario", "Cobertura"]);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toContain(`aria-current="page" href="/${path}"`);
  }
});

it("offers «Cobertura» only to whoever can view it", () => {
  const html = render("lista", { coverage: false });
  expect(labels(html)).toEqual(["Lista", "Calendario"]);
  expect(html).not.toContain("/cobertura");
});

it("keeps the month when switching", () => {
  const html = render("lista", { month: "2029-11" });
  for (const path of ["cronograma", "calendario", "cobertura"])
    expect(html).toContain(`href="/${path}?month=2029-11"`);
});
