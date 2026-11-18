import { createElement } from "react";
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ContentsByMeeting } from "@/components/contents/by-meeting-view";

// The global rule that colours action links skips anything inside a <nav>.
// The current filter chip sets its own text colour, so its links must live in
// one; otherwise the text takes the accent colour and vanishes on the fill.
it("keeps the upcoming-meetings filter links inside a nav", () => {
  const html = renderToStaticMarkup(
    createElement(ContentsByMeeting, {
      upcoming: [],
      past: [],
      period: "proximas",
      onlyMissing: false,
    }),
  );
  const filter = html.match(/<nav class="enlaces-filter"[^>]*>(.*?)<\/nav>/s);
  expect(filter).not.toBeNull();
  expect(filter![1]).toContain('aria-current="true"');
  expect(filter![1]).toContain("Todas");
  expect(filter![1]).toContain("Con faltantes (0)");
});
