// The chosen day lives in the address: coming back from a meeting shows it
// again. Changing the month by swiping: calendar-swipe.test.ts.
import { beforeEach, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
import { findAll, mount, open, textOf } from "./helpers/hook-host";

const m = vi.hoisted(() => ({ query: "" }));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("./helpers/hook-host")).hostHooks,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({}),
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
