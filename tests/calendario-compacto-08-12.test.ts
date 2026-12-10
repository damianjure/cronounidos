// Calendar 08/12/2026: on desktop the month cells show each meeting as one
// line chip (max 2 + «+N más») so five weeks fit 1280×800; details live in
// the selected-day panel.
import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CalendarMonth } from "@/components/calendar/calendar-month";
import { MobileLayoutContext } from "@/components/use-mobile-layout";
import { monthRange } from "@/lib/calendar/model";

const css = readFileSync("src/app/globals.css", "utf8");

const meeting = (n: number, time: string, title: string) => ({
  id: `0000000${n}-1111-4111-8111-111111111111`,
  title,
  date: "2026-12-12",
  startLocalTime: time,
  status: "published",
  typeName: "Ensayo",
  typeColor: "#336699",
  total: 0,
  confirmed: 0,
  criticalMissing: false,
  draft: true,
});

const render = (count: number) =>
  renderToStaticMarkup(
    h(
      MobileLayoutContext.Provider,
      { value: false },
      h(CalendarMonth, {
        meetings: [
          meeting(1, "23:30", "Ensayo de mañana"),
          meeting(2, "20:00", "Culto"),
          meeting(3, "10:00", "Reunión de jóvenes"),
        ].slice(0, count) as never[],
        range: monthRange("2026-12"),
        canCreate: false,
        initialDay: "2026-12-12",
      }),
    ),
  );

const chips = (html: string) =>
  html.match(/<div class="calendar-chips"[^>]*>[^]*?<\/div>/)?.[0] ?? "";

describe("month cell chips", () => {
  it("is one line: the name only, no time, coverage or state line", () => {
    const block = chips(render(1));
    expect(block).toContain('class="calendar-chip"');
    const visible = block.match(
      /<span class="calendar-chip-text">([^]*?)<\/span>/,
    )![1];
    expect(visible).toBe("Ensayo de mañana");
    expect(block).not.toContain("<small");
    expect(block).not.toContain("<time");
  });

  it("keeps the type dot and the coverage color on the chip", () => {
    const block = chips(render(1));
    expect(block).toMatch(/data-coverage="[a-z]+"/);
    expect(block).toMatch(/class="calendar-indicator"[^>]*background:#336699/);
  });

  it("is not interactive: the chips are hidden text, the cell is the target", () => {
    const block = chips(render(3));
    expect(block).toMatch(/^<div class="calendar-chips" aria-hidden="true">/);
    expect(block).not.toMatch(/<a |<button/);
  });

  it("keeps time, name and status on the title and the day button's name", () => {
    const html = render(1);
    expect(chips(html)).toContain('title="23:30 · Ensayo de mañana"');
    const button = html.match(
      /<button[^>]*aria-label="(Ver reuniones del 12 de diciembre[^"]*)"/,
    )![1];
    expect(button).toContain("23:30 · Ensayo de mañana");
    expect(button).toContain("Sin puestos");
    expect(button).toContain("Borrador");
  });

  it("names every meeting of the day, also those beyond the two chips", () => {
    const html = render(3);
    const button = html.match(
      /<button[^>]*aria-label="(Ver reuniones del 12 de diciembre[^"]*)"/,
    )![1];
    expect(button).toContain("3 reuniones");
    expect(button).toContain("10:00 · Reunión de jóvenes");
  });

  it("leaves days without meetings with the plain label", () => {
    expect(render(0)).toContain(
      'aria-label="Ver reuniones del 12 de diciembre"',
    );
  });

  it("shows two meetings as two chips and no «más»", () => {
    const block = chips(render(2));
    expect(block.match(/class="calendar-chip"/g)).toHaveLength(2);
    expect(block).not.toContain("más");
  });

  it("shows two chips and a «+1 más» line with three meetings", () => {
    const block = chips(render(3));
    expect(block.match(/class="calendar-chip"/g)).toHaveLength(2);
    expect(block).toContain('<span class="calendar-chips-more">+1 más</span>');
    expect(block).not.toContain("Reunión de jóvenes");
  });

  it("draws no chips on days without meetings", () => {
    expect(render(0)).not.toContain("calendar-chips");
  });
});

describe("desktop-only CSS", () => {
  it("hides chips by default and swaps them for the old cards on desktop", () => {
    expect(css).toMatch(/\.calendar-chips \{ display: none; \}/);
    const start = css.lastIndexOf("/* Calendar 08/12: one-line chips");
    expect(start).toBeGreaterThan(0);
    const block = css.slice(start);
    expect(block).toContain(
      "@media (min-width: 1200px) and (hover: hover) and (pointer: fine)",
    );
    expect(block).toMatch(
      /\.calendar-day > \.calendar-chips \{ display: block;/,
    );
    expect(block).toMatch(/\.calendar-day > \.calendar-day-pair/);
    expect(block).toMatch(/text-overflow: ellipsis/);
    expect(block).toMatch(/min-height: 78px/);
    // The whole cell is the 44+ px target: the day button itself covers it.
    expect(block).toMatch(/\.calendar-day \{[^}]*position: relative/);
    expect(block).toMatch(
      /\.calendar-day h3 \.calendar-day-select \{[^}]*position: absolute;[^}]*inset: 0/,
    );
    expect(block).not.toContain("::after");
    expect(block).toMatch(/\.calendar-chips \{[^}]*pointer-events: none/);
  });

  it("keeps the «+» of an empty day in the bottom strip, off the cell center", () => {
    const block = css.slice(
      css.lastIndexOf("/* Calendar 08/12: one-line chips"),
    );
    // 34 px at the bottom of a 78 px row: a click in the middle selects the day.
    expect(block).toMatch(
      /\.calendar-day \.calendar-add \{ position: absolute; inset: auto 0 0; z-index: 1; min-height: 34px; \}/,
    );
  });

  it("paints chip borders from the status tokens", () => {
    for (const color of ["green", "yellow", "red", "gray"])
      expect(css).toMatch(
        new RegExp(
          `\\.calendar-chip\\[data-coverage="${color}"\\]\\s*\\{[^}]*var\\(--status-${color}\\)`,
        ),
      );
  });
});
