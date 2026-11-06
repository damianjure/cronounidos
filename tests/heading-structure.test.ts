import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PublicAgenda, type PublicRow } from "@/components/public-agenda";
import { PrintSheet } from "@/components/agenda/print-sheet";

const row: PublicRow = {
  meeting_id: "m1",
  starts_at: "2026-11-22T13:00:00Z",
  timezone: "America/Argentina/Buenos_Aires",
  activity: "Bienvenida",
  duration_seconds: 600,
  sort_order: 1,
  is_free: false,
} as PublicRow;

it("the public agenda day heading is an h2 under the page h1", () => {
  const html = renderToStaticMarkup(h(PublicAgenda, { rows: [row] }));
  expect(html).toContain("<h2>");
  expect(html).not.toContain("<h3");
});

it("the print sheet adds no second h1 to the consultation page", () => {
  const html = renderToStaticMarkup(
    h(PrintSheet, { title: "Culto", date: "2026-11-22", blocks: [] }),
  );
  expect(html).not.toContain("<h1");
});
