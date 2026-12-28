import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PrintSheet } from "@/components/agenda/print-sheet";

it("the print sheet adds no second h1 to the consultation page", () => {
  const html = renderToStaticMarkup(
    h(PrintSheet, { title: "Culto", date: "2026-11-22", blocks: [] }),
  );
  expect(html).not.toContain("<h1");
});
