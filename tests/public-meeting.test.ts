import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PublicMeeting } from "@/components/public-meeting";
import {
  parsePublicCard,
  publicDescription,
  type PublicCard,
  type PublicRow,
} from "@/lib/agenda/public-meeting";
import { parsePublicNow } from "@/lib/public-now";

// The shared link (owner, 27/12/2026): made for whoever serves in the meeting,
// but it opens without an account, so it never names people nor other meetings.
const id = "11111111-1111-4111-8111-111111111111";
const TZ = "America/Argentina/Buenos_Aires";
const card = (over: Partial<PublicCard> = {}): PublicCard => ({
  status: "published",
  church: "Iglesia Demo",
  title: "Reunión de domingo",
  series: "Raíces",
  address: "Calle Ficticia 1",
  starts_at: "2027-01-17T13:00:00Z",
  timezone: TZ,
  updated_at: "2027-01-14T21:30:00Z",
  ...over,
});
const row = (
  sort_order: number,
  activity: string,
  starts_at: string,
  minutes: number,
): PublicRow => ({
  meeting_id: id,
  activity,
  starts_at,
  duration_seconds: minutes * 60,
  timezone: TZ,
  sort_order,
  is_free: false,
});
const rows = [
  row(1, "Bienvenida", "2027-01-17T13:00:00Z", 5),
  row(3, "Mensaje", "2027-01-17T13:50:00Z", 40),
];
const html = (c = card(), r = rows, now?: Set<string>) =>
  renderToStaticMarkup(
    h(PublicMeeting, { id, card: c, rows: r, nowKeys: now }),
  );
const words = (markup: string) =>
  markup
    .replace(/<!-- -->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");

describe("the shared link of a published meeting", () => {
  it("says which meeting it is, from when to when, and when it last changed", () => {
    const text = words(html());
    expect(html()).toContain("<h1>Reunión de domingo</h1>");
    expect(text).toContain("Iglesia Demo Reunión de domingo Raíces");
    expect(text).toContain("Domingo 17 de enero 10:00 a 11:30");
    expect(text).toContain("2 actividades · 1 h 30 min");
    expect(text).toContain("10:00 Bienvenida 5 min 10:50 Mensaje 40 min");
    expect(text).toContain("Última actualización: jueves 14 de enero, 18:30");
  });
  it("sends whoever wants the names to the program that asks for the account", () => {
    expect(html()).toContain(`href="/cronograma/${id}/ver"`);
    expect(words(html())).toContain("Los nombres se ven con tu cuenta.");
  });
  it("puts the end and the place in «Agendar»", () => {
    const href = html().match(/href="(https:\/\/calendar[^"]+)"/)![1];
    const params = new URL(href.replaceAll("&amp;", "&")).searchParams;
    expect(params.get("dates")).toBe("20270117T130000Z/20270117T143000Z");
    expect(params.get("location")).toBe("Calle Ficticia 1");
  });
  it("marks only the running activity, and nothing if that read failed", () => {
    const now = parsePublicNow([
      { meeting_id: id, activity: "Mensaje", sort_order: 3 },
    ]);
    expect(html(card(), rows, now)).toMatch(/Ahora <\/strong>Mensaje/);
    expect(html(card(), rows, now).match(/Ahora/g)).toHaveLength(1);
    expect(html(card(), rows, parsePublicNow(null))).not.toContain("Ahora");
  });
  it("without public activities it still gives day and time, never «NaN»", () => {
    const text = words(html(card({ series: null, church: null }), []));
    expect(text).toContain("Domingo 17 de enero 10:00");
    expect(text).not.toMatch(/El programa|NaN| a 1/);
  });
});

it.each([
  ["cancelled", "Esta reunión se canceló"],
  ["finished", "Esta reunión ya terminó"],
] as const)("a %s meeting says so and offers no program", (status, label) => {
  const markup = html(card({ status, address: null }), []);
  expect(words(markup)).toContain(label);
  expect(words(markup)).toContain("Domingo 17 de enero, 10:00");
  expect(words(markup)).not.toMatch(/El programa|Agendar|Ver personas/);
  // No way from here to any other meeting (owner, 27/12/2026).
  expect(markup).not.toContain("/reuniones/");
  expect(words(markup)).not.toMatch(/próxima/i);
});

describe("what a chat shows under the title", () => {
  it("day, times and church; the state first when there is one", () => {
    expect(publicDescription(card(), rows)).toBe(
      "Domingo 17 de enero, 10:00 a 11:30 · Iglesia Demo",
    );
    expect(publicDescription(card({ status: "cancelled" }), [])).toBe(
      "Se canceló · Domingo 17 de enero, 10:00 · Iglesia Demo",
    );
  });
});

describe("parsePublicCard", () => {
  it("null when there is no such meeting; blank texts are absent", () => {
    expect(parsePublicCard([])).toBeNull();
    expect(parsePublicCard([card({ series: " " })])?.series).toBeNull();
  });
  it("an odd answer is an error, not «no existe»", () => {
    expect(() => parsePublicCard([{ status: "draft" }])).toThrow();
    expect(() => parsePublicCard(null)).toThrow();
  });
});
