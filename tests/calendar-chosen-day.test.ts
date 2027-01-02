// The chosen day lives in the address: coming back from a meeting shows it
// again. On a phone the month also changes by swiping the grid.
import { beforeEach, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
import { findAll, mount, open, textOf } from "./helpers/hook-host";

const m = vi.hoisted(() => ({ query: "" }));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("./helpers/hook-host")).hostHooks,
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(m.query),
}));
vi.mock("next/link", async () => ({
  default: (await import("./helpers/hook-host")).stub("Link"),
  useLinkStatus: () => ({ pending: false }),
}));
vi.mock("@/components/use-mobile-layout", () => ({
  useMobileLayout: () => true,
}));
import { CalendarMonth } from "@/components/calendar/calendar-month";
import { monthRange, type CalendarMeeting } from "@/lib/calendar/model";

const meeting = {
  id: "00000000-0000-4000-8000-000000000001",
  title: "Encuentro",
  date: "2027-01-09",
  typeColor: "#112233",
  total: 0,
  confirmed: 0,
  criticalMissing: 0,
} as unknown as CalendarMeeting;
const replace = vi.fn();
beforeEach(() => {
  m.query = "";
  replace.mockReset();
  vi.stubGlobal("window", {
    location: { href: "https://app.test/crono/calendario?month=2027-01" },
    history: { replaceState: replace },
    matchMedia: () => ({ matches: false }),
  });
});

function month() {
  const host = mount(() =>
    (CalendarMonth as (props: object) => ReactElement)({
      meetings: [meeting],
      range: monthRange("2027-01"),
      canCreate: true,
      today: "2027-01-02",
    }),
  );
  const find = (test: Parameters<typeof findAll>[1]) =>
    findAll(open(host.output), test);
  const button = (label: RegExp) =>
    find(
      (n) =>
        n.type === "button" &&
        label.test(String(n.props["aria-label"] ?? textOf(n))),
    )[0];
  return {
    panel: () =>
      textOf(find((n) => n.props.className === "calendar-selected-day")[0]),
    press: (label: RegExp) => (button(label).props.onClick as () => void)(),
    links: () =>
      find((n) => typeof n.props.href === "string").map((n) => n.props.href),
    grid: () => find((n) => n.props.className === "calendar-scroll")[0].props,
  };
}

it("writes the chosen day in the address and takes it away again", () => {
  const s = month();
  s.press(/del 9 de enero/);
  expect(String(replace.mock.lastCall?.[2])).toBe(
    "https://app.test/crono/calendario?month=2027-01&dia=2027-01-09",
  );
  s.press(/lo que sigue/);
  expect(String(replace.mock.lastCall?.[2])).toBe(
    "https://app.test/crono/calendario?month=2027-01",
  );
});

it("opens on the day the address says, only if it is of this month", () => {
  m.query = "month=2027-01&dia=2027-01-09";
  expect(month().panel()).toContain("Sábado, 9 de enero");
  for (const other of ["2027-02-09", "x"]) {
    m.query = `dia=${other}`;
    expect(month().panel()).toContain("Lo que sigue en enero");
  }
});

it("what opens from a chosen day knows to come back to it", () => {
  m.query = "dia=2027-01-09";
  const links = month().links();
  expect(links).toContain(
    `/cronograma/${meeting.id}/ver?volver=calendario-dia`,
  );
  expect(links).toContain(
    "/cronograma/nueva?date=2027-01-09&volver=calendario-dia",
  );
  m.query = "";
  expect(month().links().join()).not.toContain("calendario-dia");
});

it.each([
  ["to the left: the next month", -90, 5, "touch", ["next"]],
  ["to the right: the one before", 90, 5, "touch", ["previous"]],
  ["a short one: nothing", -30, 2, "touch", []],
  ["mostly down: it is the page's scroll", -90, 80, "touch", []],
  ["with a mouse: nothing", -90, 5, "mouse", []],
])("swiping the grid %s", (_, dx, dy, pointerType, expected) => {
  const clicked: string[] = [];
  const style = {} as Record<string, string>;
  const currentTarget = {
    style,
    closest: () => ({
      querySelector: (selector: string) => ({
        click: () => clicked.push(selector.match(/"(\w+)"/)![1]),
      }),
    }),
  };
  const grid = month().grid() as Record<string, (event: object) => void>;
  const at = (clientX: number, clientY: number) => ({
    isPrimary: true,
    pointerType,
    clientX,
    clientY,
    currentTarget,
  });
  grid.onPointerDown(at(200, 300));
  grid.onPointerMove(at(200 + dx, 300 + dy));
  grid.onPointerUp(at(200 + dx, 300 + dy));
  expect(clicked).toEqual(expected);
  expect(style.transform ?? "").toBe("");
});

it("a gesture the phone takes over changes nothing", () => {
  const clicked = vi.fn();
  const currentTarget = {
    style: {} as Record<string, string>,
    closest: () => ({ querySelector: () => ({ click: clicked }) }),
  };
  const grid = month().grid() as Record<string, (event: object) => void>;
  const at = (clientX: number) => ({
    isPrimary: true,
    pointerType: "touch",
    clientX,
    clientY: 300,
    currentTarget,
  });
  grid.onPointerDown(at(200));
  grid.onPointerMove(at(110));
  expect(currentTarget.style.transform).toBe("translateX(-80px)");
  grid.onPointerCancel(at(110));
  grid.onPointerUp(at(110));
  expect(currentTarget.style.transform).toBe("");
  expect(clicked).not.toHaveBeenCalled();
});
