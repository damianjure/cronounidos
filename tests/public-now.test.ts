import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PublicAgenda, type PublicRow } from "@/components/public-agenda";
import { nowKeys, parsePublicNow } from "@/lib/public-now";

const meeting = "5b0f6f4e-0000-4000-8000-000000000001";
const row = (activity: string, sort_order: number): PublicRow => ({
  meeting_id: meeting,
  activity,
  starts_at: "2029-10-01T13:00:00Z",
  duration_seconds: 600,
  timezone: "America/Argentina/Buenos_Aires",
  sort_order,
});
const rows = [row("Alabanza", 0), row("Mensaje", 2)];

describe("public «Ahora»", () => {
  it("marks only the running public block", () => {
    const html = renderToStaticMarkup(
      createElement(PublicAgenda, {
        rows,
        individual: true,
        nowKeys: nowKeys([
          { meeting_id: meeting, activity: "Mensaje", sort_order: 2 },
        ]),
      }),
    );
    expect(html.match(/Ahora/g)).toHaveLength(1);
    expect(html).toMatch(/Ahora <\/strong>Mensaje/);
  });
  it("shows no «Ahora» without a live meeting", () => {
    expect(
      renderToStaticMarkup(
        createElement(PublicAgenda, { rows, individual: true }),
      ),
    ).not.toContain("Ahora");
  });
  it("degrades to no «Ahora» when the response is malformed", () => {
    expect(parsePublicNow(null).size).toBe(0);
    expect(parsePublicNow([{ meeting_id: "x" }]).size).toBe(0);
    expect(
      parsePublicNow([{ meeting_id: meeting, activity: "A", sort_order: 1 }])
        .size,
    ).toBe(1);
  });
});
