import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { CoverageMeetingPicker } from "@/components/coverage-meeting-picker";
it("keeps the month, selected meeting and a working no-JS submit fallback", () => {
  const html = renderToStaticMarkup(
    h(CoverageMeetingPicker, {
      month: "2026-11",
      selected: "m1",
      meetings: [{ id: "m1", date: "2026-11-06", title: "Encuentro" }],
    }),
  );
  expect(html).toContain('name="month" value="2026-11"');
  expect(html).toContain('name="reunion"');
  expect(html).toContain('value="m1" selected');
  expect(html).toContain("vie 6 nov · Encuentro");
  expect(html).toContain(">Ver</button>");
});
