import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseMeetingHeader } from "@/lib/agenda/meeting-header";
import { UpcomingMeetings } from "@/components/upcoming-meetings";

// Old issue 9 (08/12/2026): the next meeting's card says which church, the
// meeting title and its series, when the public read returns them.
const next = {
  id: "10000000-0000-4000-8000-000000000001",
  startsAt: "2026-12-13T13:00:00Z",
  timezone: "America/Argentina/Buenos_Aires",
  durationSeconds: 3600,
  running: null,
} as never;

describe("parseMeetingHeader", () => {
  it("reads the first row and trims empty values to null", () => {
    expect(
      parseMeetingHeader([{ church: "Iglesia", title: " ", series: null }]),
    ).toEqual({ church: "Iglesia", title: null, series: null });
  });

  it("returns null for a missing or odd answer", () => {
    expect(parseMeetingHeader(null)).toBeNull();
    expect(parseMeetingHeader([])).toBeNull();
    expect(parseMeetingHeader([{ church: 3 }])).toBeNull();
  });
});

describe("UpcomingMeetings header", () => {
  const render = (header: unknown) =>
    renderToStaticMarkup(
      createElement(UpcomingMeetings, { next, later: [], header } as never),
    ).replaceAll("<!-- -->", "");

  it("shows church, title and series", () => {
    const html = render({
      church: "Iglesia Demo",
      title: "Celebración",
      series: "Fe",
    });
    expect(html).toContain("Próxima reunión · Iglesia Demo");
    expect(html).toMatch(
      /class="upcoming-title">Celebración<span class="upcoming-series"> · Fe<\/span>/,
    );
    expect(html).toContain("text=Celebraci");
  });

  it("without a header it stays as before", () => {
    const html = render(null);
    expect(html).toContain(">Próxima reunión</p>");
    expect(html).not.toContain("upcoming-title");
  });
});
