import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { NextMeetingCard } from "../src/components/inicio/meeting-cards";

const card = (live: boolean) =>
  renderToStaticMarkup(
    createElement(NextMeetingCard, {
      meeting: {
        id: "m1",
        title: "Culto",
        date: "2026-12-24",
        status: "published",
      },
      card: { live, kicker: "Hoy" } as Parameters<
        typeof NextMeetingCard
      >[0]["card"],
      canEdit: true,
      readyAreas: 0,
      totalAreas: 3,
      pendingTeamsHref: "/cronograma/m1/personas",
    }),
  );

it("before the meeting, the card says what is left to prepare", () => {
  const html = card(false);
  expect(html).toContain("Sin empezar");
  expect(html).toContain("Completar equipos pendientes");
});

it("during the live meeting it only opens the live, with no preparation left", () => {
  const html = card(true);
  expect(html).toContain("Abrir en vivo");
  expect(html).not.toContain("Sin empezar");
  expect(html).not.toContain("Equipos listos");
  expect(html).not.toContain("Completar equipos pendientes");
});

const opens = (canEdit: boolean, live: boolean, canPublish?: boolean) =>
  renderToStaticMarkup(
    createElement(NextMeetingCard, {
      meeting: {
        id: "m1",
        title: "Culto",
        date: "2026-12-24",
        status: "published",
      },
      card: { live, kicker: "Hoy", canPublish } as Parameters<
        typeof NextMeetingCard
      >[0]["card"],
      canEdit,
      readyAreas: 0,
      totalAreas: 0,
    }),
  );

it("opens «Ver» for who edits and cannot publish, and keeps the rest", () => {
  expect(opens(true, false, false)).toContain(
    'href="/cronograma/m1/ver?volver=inicio"',
  );
  expect(opens(true, false)).toContain('href="/cronograma/m1"');
  expect(opens(false, false)).toContain(
    'href="/cronograma/m1/ver?volver=inicio"',
  );
  // The live console does not depend on publishing.
  expect(opens(true, true, false)).toContain('href="/en-vivo/m1"');
});
