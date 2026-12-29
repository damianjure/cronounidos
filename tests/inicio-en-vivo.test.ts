import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { NextMeetingCard } from "../src/components/inicio/meeting-cards";

type Areas = Parameters<typeof NextMeetingCard>[0]["areas"];
const area = (name: string, state: Areas[number]["state"]): Areas[number] => ({
  teamId: name,
  name,
  state,
  required: 0,
  requiredDone: 0,
});
const none = ["Bienvenida", "Música", "Sonido"].map((n) => area(n, "pending"));

const card = (live: boolean, areas = none) =>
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
      areas,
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
      areas: [],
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

// Owner, 28/12/2026: each team lights up in its color once it is ready.
it("shows every team with its icon, filled only when it is ready", () => {
  const html = card(false, [
    area("Bienvenida", "ready"),
    area("Música", "pending"),
    area("Sonido", "ready"),
    area("Recepción", "not_involved"),
  ]);
  const dots = html.match(/<span class="team-dot"[^>]*>/g)!;
  expect(dots).toHaveLength(3);
  expect(dots.map((d) => d.includes('data-mine="true"'))).toEqual([
    true,
    false,
    true,
  ]);
  expect(new Set(dots.map((d) => d.match(/data-team="(\w+)"/)![1])).size).toBe(
    3,
  );
  expect(html).toContain('aria-valuenow="2"');
  expect(html).toContain('aria-valuemax="3"');
  expect(html).toContain("Falta: Música");
  expect(html).not.toContain("Recepción");
});

it("names two missing teams and counts the rest", () => {
  const left = ["Multimedia", "Música", "Programa", "Sonido"];
  const html = card(false, [
    area("Bienvenida", "ready"),
    ...left.map((n) => area(n, "pending")),
  ]);
  expect(html).toContain("Falta: Multimedia, Música y 2 más");
  // Three fit whole; with none ready the line would only repeat «0 de 3».
  expect(
    card(false, [area("Bienvenida", "ready"), ...none.slice(1)]),
  ).toContain("Falta: Música, Sonido");
  expect(card(false)).not.toContain("Falta:");
});

it("says it once when every team is ready", () => {
  const html = card(
    false,
    none.map((a) => ({ ...a, state: "ready" as const })),
  );
  expect(html).toContain("Todos");
  expect(html).not.toContain("3 de 3");
  expect(html).not.toContain("Falta:");
});
