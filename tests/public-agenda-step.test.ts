import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PublicAgendaStep } from "@/components/editor/public-agenda-step";
import { PublicMeeting } from "@/components/public-meeting";
import { publicDocument, publicWhen } from "@/lib/share-program/model";
import type { PublishedProgram } from "@/lib/share-program/model";

const row = (name: string, show: boolean, publicName = "") => ({
  clientKey: name,
  name,
  free: false,
  show,
  publicName,
});
const step = (on: boolean) =>
  renderToStaticMarkup(
    createElement(PublicAgendaStep, {
      initial: {
        on,
        rows: [row("Prédica", true, "Mensaje"), row("Ofrenda", false)],
        lines: [{ text: "Café", offsetMinutes: 30 }],
      },
      start: "11:00",
      times: { Prédica: "11:40" },
      hasTemplate: true,
      unreadTemplate: false,
      onChange: () => {},
    }),
  );

it("the publish question says what is seen outside, with its words and times", () => {
  const html = step(true);
  expect(html).toContain("Se ve 1 de 2 actividades y 1 renglón tuyo");
  expect(html).toContain("Elegir qué se ve");
  expect(html).toContain("Mensaje");
  expect(html).toContain("En el programa: Prédica");
  expect(html).toContain("11:40");
  expect(html).toContain('value="11:30"');
  expect(html).toContain("Usar esto en las próximas reuniones");
});

it("out of the agenda it says so and offers nothing to choose", () => {
  const html = step(false);
  expect(html).toContain("No se publica. El equipo la ve igual en la app.");
  expect(html).not.toContain("Elegir qué se ve");
});

const program = {
  meetingId: "m",
  title: "Domingo",
  churchName: null,
  meetingType: null,
  date: "2099-03-01",
  timezone: "America/Argentina/Buenos_Aires",
  scheduledStart: "2099-03-01T14:00:00Z",
  revision: 1,
  publishedAt: "2099-02-01T14:00:00Z",
  publicLines: [{ text: "Café", offsetMinutes: 0 }],
  blocks: [
    { name: "Previa", visibility: "internal", durationSeconds: 1800 },
    {
      name: "Prédica",
      publicName: "Mensaje",
      visibility: "public",
      durationSeconds: 600,
    },
  ].map((b) => ({
    id: b.name,
    free: false,
    people: [],
    guests: [],
    subactivities: [],
    songs: [],
    ...b,
  })),
} as PublishedProgram;

it("the public PDF and the shared message read as the public link", () => {
  expect(publicDocument(program).rows.map((r) => [r.time, r.name])).toEqual([
    ["11:00", "Café"],
    ["11:30", "Mensaje"],
  ]);
  expect(publicDocument(program).rows[0].duration).toBeUndefined();
  expect(publicWhen(program)).toContain("11:00");
  expect(publicWhen({ ...program, publicLines: [] })).toContain("11:30");
});

it("the public page does not count a line as an activity nor give it a duration", () => {
  const base = {
    meeting_id: "m",
    timezone: "America/Argentina/Buenos_Aires",
  };
  const html = renderToStaticMarkup(
    createElement(PublicMeeting, {
      id: "m",
      card: {
        status: "published",
        church: null,
        title: "Domingo",
        series: null,
        address: null,
        starts_at: "2099-03-01T14:00:00Z",
        timezone: base.timezone,
        updated_at: null,
      },
      rows: [
        {
          ...base,
          activity: "Café",
          starts_at: "2099-03-01T14:00:00Z",
          duration_seconds: 0,
          sort_order: -1,
        },
        {
          ...base,
          activity: "Mensaje",
          starts_at: "2099-03-01T14:30:00Z",
          duration_seconds: 600,
          sort_order: 1,
        },
      ],
    }),
  );
  expect(html).toContain("1 actividad ·");
  expect(html).not.toMatch(/>0 min/);
});

it("a template that could not be read is not offered to be replaced", () => {
  const html = renderToStaticMarkup(
    createElement(PublicAgendaStep, {
      initial: { on: true, rows: [row("Prédica", false)], lines: [] },
      start: "11:00",
      times: {},
      hasTemplate: false,
      unreadTemplate: true,
      onChange: () => {},
    }),
  );
  expect(html).toContain("No se pudo leer la plantilla de la iglesia");
  expect(html).not.toContain("Usar esto en las próximas reuniones");
});
