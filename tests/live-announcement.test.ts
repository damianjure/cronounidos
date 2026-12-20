import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LiveAnnouncer } from "@/components/live/live-announcer";
import { liveAnnouncement } from "@/lib/live/announcement";

describe("what a screen reader hears during the live", () => {
  const running = { status: "running", now: "Anuncios", next: "Ofrenda" };

  it("says what is on and what follows", () => {
    expect(liveAnnouncement(running)).toBe("Ahora: Anuncios. Sigue: Ofrenda.");
    expect(liveAnnouncement({ ...running, next: null })).toBe(
      "Ahora: Anuncios.",
    );
    expect(liveAnnouncement({ ...running, now: null })).toBe(
      "Entre actividades. Sigue: Ofrenda.",
    );
  });

  it("says the part and that it is their turn", () => {
    expect(
      liveAnnouncement({ ...running, part: "Adoración", mine: true }),
    ).toBe("Ahora: Anuncios, Adoración, te toca. Sigue: Ofrenda.");
  });

  it("says when it stops, and nothing before it starts", () => {
    expect(liveAnnouncement({ ...running, status: "interrupted" })).toBe(
      "La jornada está interrumpida.",
    );
    expect(liveAnnouncement({ ...running, status: "finished" })).toBe(
      "La reunión terminó.",
    );
    expect(liveAnnouncement({ ...running, status: "ready" })).toBe("");
  });

  it("starts empty, so the page does not repeat what it already shows", () => {
    const html = renderToStaticMarkup(
      createElement(LiveAnnouncer, { text: "Ahora: Anuncios." }),
    );
    expect(html).toContain('aria-live="polite"');
    expect(html).not.toContain("Anuncios");
  });
});
