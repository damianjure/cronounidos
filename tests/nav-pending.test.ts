// A tab, a filter or a month that only changes the address' query has no
// loading screen of its own: the tapped one answers at once.
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { readAppCss } from "./helpers/app-css";

const m = vi.hoisted(() => ({ pending: "" }));
vi.mock("next/link", async () => {
  const { createContext, createElement, useContext } = await import("react");
  const Href = createContext("");
  return {
    default: ({ children, ...props }: React.ComponentProps<"a">) =>
      createElement(
        Href.Provider,
        { value: props.href ?? "" },
        createElement("a", props, children),
      ),
    useLinkStatus: () => ({ pending: useContext(Href) === m.pending }),
  };
});
import { BandejaHeader } from "@/components/bandeja/bandeja-header";
import { MonthNav } from "@/components/calendar/calendar-month";
import { CoverageMonthNav } from "@/components/coverage-tabs";
import { PersonasTabs } from "@/components/personas/personas-tabs";

const marked = (html: string) =>
  (html.match(/<a[^>]*>.*?<\/a>/g) ?? [])
    .filter((a) => a.includes("data-nav-pending"))
    .map((a) => a.match(/href="([^"]*)"/)?.[1]);
beforeEach(() => {
  m.pending = "";
});

const screens: [string, string, () => string][] = [
  [
    "Bandeja",
    "/bandeja?tab=leer",
    () =>
      renderToStaticMarkup(
        h(BandejaHeader, { current: "responder", counts: { leer: 2 } }),
      ),
  ],
  [
    "Personas",
    "/personas?view=equipos",
    () =>
      renderToStaticMarkup(
        h(PersonasTabs, {
          current: "personas",
          pending: null,
          tabs: [
            { key: "personas", label: "Personas" },
            { key: "equipos", label: "Equipos" },
          ],
        }),
      ),
  ],
  [
    "the calendar's month",
    "/calendario?month=2027-02",
    () =>
      renderToStaticMarkup(
        h(MonthNav, { previous: "2026-12", next: "2027-02" }),
      ),
  ],
  [
    "Cobertura's month",
    "/cobertura?month=2027-02",
    () =>
      renderToStaticMarkup(
        h(CoverageMonthNav, {
          base: "/cobertura",
          label: "Enero de 2027",
          previous: "2026-12",
          next: "2027-02",
        }),
      ),
  ],
];
it.each(screens)("%s marks only what was tapped", (_, href, render) => {
  expect(marked(render())).toEqual([]);
  m.pending = href;
  expect(marked(render())).toEqual([href]);
});

it("the tapped tab takes the look of the open one, which lets it go", () => {
  const css = readAppCss().replace(/\s+/g, " ");
  const tabs = ":is(.section-tabs, .view-tabs)";
  const rule = (selector: string) =>
    css.split(`${selector} {`)[1]?.split("}")[0] ?? "";
  const tapped = "a:has([data-nav-pending])";
  const others = ":has([data-nav-pending]) > a:not(:has([data-nav-pending]))";
  expect(rule(`${tabs} > ${tapped}`)).toContain(
    "background: var(--selection-bg)",
  );
  expect(rule(`${tabs}${others}`)).toContain("background: transparent");
  // A filter's open look is another one: the soft fill with the accent edge.
  expect(rule(`.filter-pills > ${tapped}`)).toContain(
    "background: var(--wash)",
  );
  expect(rule(`.filter-pills${others}`)).toContain("box-shadow: none");
});
