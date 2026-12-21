import { expect, it } from "vitest";
import {
  addExtraDay,
  daysCount,
  groupByMonth,
  submitLabel,
  toggleDay,
  toggleMonth,
} from "@/lib/availability/day-picker";
import {
  collectDates,
  firstAskableDay,
  upcomingSundays,
} from "@/lib/availability/dates";

const sundays = ["2026-12-20", "2026-12-27", "2027-01-03", "2027-01-10"];

it("groups the days by month, in order", () => {
  expect(groupByMonth([...sundays].reverse())).toEqual([
    ["2026-12-20", "2026-12-27"],
    ["2027-01-03", "2027-01-10"],
  ]);
});

it("toggles one day on and off", () => {
  const on = toggleDay(new Set(), "2026-12-20");
  expect([...on]).toEqual(["2026-12-20"]);
  expect(toggleDay(on, "2026-12-20").size).toBe(0);
});

it("«Todo el mes» selects the month, and the next press clears only that month", () => {
  const [dec, jan] = groupByMonth(sundays);
  const all = toggleMonth(new Set(["2027-01-03"]), dec);
  expect([...all].sort()).toEqual(["2026-12-20", "2026-12-27", "2027-01-03"]);
  // Another month is untouched by it: January completes, then clears alone.
  const full = toggleMonth(all, jan);
  expect(full.size).toBe(4);
  expect([...toggleMonth(full, jan)].sort()).toEqual([
    "2026-12-20",
    "2026-12-27",
  ]);
  expect([...toggleMonth(all, dec)]).toEqual(["2027-01-03"]);
});

it("adds a free day as one more selected day, several allowed", () => {
  const first = addExtraDay(
    { offered: sundays, extras: [], selected: new Set() },
    "2026-12-23",
    "2026-12-20",
  )!;
  expect(first.extras).toEqual(["2026-12-23"]);
  const second = addExtraDay(
    { offered: sundays, extras: first.extras, selected: first.selected },
    "2026-12-26",
    "2026-12-20",
  )!;
  expect(second.extras).toEqual(["2026-12-23", "2026-12-26"]);
  expect([...second.selected].sort()).toEqual(["2026-12-23", "2026-12-26"]);
});

it("an offered day typed as free day is only selected, and bad days are refused", () => {
  const same = addExtraDay(
    { offered: sundays, extras: [], selected: new Set() },
    "2026-12-27",
    "2026-12-20",
  )!;
  expect(same.extras).toEqual([]);
  expect(same.selected.has("2026-12-27")).toBe(true);
  const state = { offered: sundays, extras: [], selected: new Set<string>() };
  expect(addExtraDay(state, "", "2026-12-20")).toBeNull();
  expect(addExtraDay(state, "2026-12-01", "2026-12-20")).toBeNull();
});

it("counts the days on the submit button", () => {
  expect(daysCount(1)).toBe("1 día");
  expect(daysCount(3)).toBe("3 días");
  expect(submitLabel(3, "Preguntar")).toBe("Preguntar 3 días");
  expect(submitLabel(1, "Preguntar")).toBe("Preguntar 1 día");
  expect(submitLabel(2, "Marcar días", "Marcar")).toBe("Marcar 2 días");
  expect(submitLabel(0, "Consultar a todo el equipo")).toBe(
    "Consultar a todo el equipo",
  );
});

it("the form sends every checked day plus the free one together", () => {
  const form = new FormData();
  for (const d of ["2026-12-27", "2026-12-20", "2026-12-23"])
    form.append("dates", d);
  form.append("extra", "2026-12-26");
  expect(collectDates(form)).toEqual([
    "2026-12-20",
    "2026-12-23",
    "2026-12-26",
    "2026-12-27",
  ]);
});

it("late on a Sunday in Argentina, that day is no longer offered", () => {
  const before = firstAskableDay(new Date("2026-12-20T20:59:00-03:00"));
  const after = firstAskableDay(new Date("2026-12-20T21:00:00-03:00"));
  expect(upcomingSundays(before, 1)).toEqual(["2026-12-20"]);
  expect(upcomingSundays(after, 1)).toEqual(["2026-12-27"]);
});
