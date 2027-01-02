// On a phone the month follows the finger with its neighbour beside it. The
// arrows take no part: nothing lights up and the grid is never taken away
// (owner, 02/01/2027).
import { beforeEach, expect, it, vi } from "vitest";
import { findAll, mount, open, textOf, type Node } from "./helpers/hook-host";

const m = vi.hoisted(() => ({ push: vi.fn(), calm: false }));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("./helpers/hook-host")).hostHooks,
}));
vi.mock("react-dom", () => ({ flushSync: (run: () => void) => run() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: m.push }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/link", async () => ({
  default: (await import("./helpers/hook-host")).stub("Link"),
  useLinkStatus: () => ({ pending: false }),
}));
vi.mock("@/components/use-mobile-layout", () => ({
  useMobileLayout: () => true,
}));
import { CalendarBoard } from "@/components/calendar/calendar-month";
import { settleEase, swipeWay } from "@/components/calendar/use-month-swipe";
import { monthRange, type CalendarMeeting } from "@/lib/calendar/model";

const WIDTH = 350;
type Board = {
  props: {
    children: [
      unknown,
      unknown,
      { type: (props: object) => unknown; props: object },
    ];
  };
};
type Motion = { frames: Keyframe[]; ms: number; onfinish?: () => void };

beforeEach(() => {
  m.push.mockReset();
  m.calm = false;
  vi.stubGlobal("window", { matchMedia: () => ({ matches: m.calm }) });
});

function board() {
  const january = [
    {
      id: "1",
      title: "Encuentro",
      date: "2027-01-09",
      total: 0,
      confirmed: 0,
    },
  ] as unknown as CalendarMeeting[];
  // The month keeps state of its own: it runs in the same host as the board.
  const host = mount(() => {
    const out = (CalendarBoard as (props: object) => Board)({
      meetings: january,
      range: monthRange("2027-01"),
      filter: "team",
      canCreate: false,
      today: "2027-01-02",
    });
    const [title, above, month] = out.props.children;
    return [title, above, month.type(month.props)];
  });
  const find = (test: (n: Node) => boolean) => findAll(open(host.output), test);
  const motions: Motion[] = [];
  const sides: Record<string, object> = {
    "-1": { offsetLeft: -WIDTH, offsetHeight: 250 },
    "0": { offsetLeft: 0, offsetHeight: 300 },
    "1": { offsetLeft: WIDTH, offsetHeight: 250 },
  };
  const el = {
    style: {} as Record<string, string>,
    offsetHeight: 300,
    querySelector: (s: string) => sides[s.match(/(-?\d)/)![1]],
    animate(frames: Keyframe[], { duration }: { duration: number }) {
      const motion = { frames, ms: duration, cancel: vi.fn() };
      motions.push(motion);
      return motion;
    },
  };
  const capture = vi.fn();
  const send = (name: string, x: number, y: number, t: number, over = {}) => {
    const pager = find((n) => n.props.className === "calendar-pager")[0];
    (pager.props.ref as { current: unknown }).current = el;
    const grid = find((n) => n.props.className === "calendar-scroll")[0].props;
    (grid[name] as (event: object) => void)({
      isPrimary: true,
      pointerType: "touch",
      pointerId: 1,
      clientX: x,
      clientY: y,
      timeStamp: t,
      currentTarget: { setPointerCapture: capture },
      ...over,
    });
  };
  return {
    el,
    motions,
    capture,
    send,
    /** Slow: it stops before letting go, so only the distance counts. */
    swipe(dx: number, dy = 0, over = {}) {
      send("onPointerDown", 200, 300, 0, over);
      const way = Math.sign(dx);
      send("onPointerMove", 200 + way * 10, 300 + dy / 2, 20, over);
      send("onPointerMove", 200 + dx, 300 + dy, 200, over);
      send("onPointerUp", 200 + dx, 300 + dy, 400, over);
    },
    land: () => motions.at(-1)!.onfinish!(),
    title: () => textOf(find((n) => n.type === "h2")[0]),
    panes: () =>
      find((n) => n.props.className === "calendar-pane").map((pane) => [
        pane.props["data-way"],
        pane.props.inert,
        findAll([pane], (n) => n.type === "section")[0].props["aria-label"],
      ]),
    lit: () => find((n) => "data-nav-pending" in n.props).length,
  };
}

it.each([
  ["far enough", -90, 5, 0, 1],
  ["far enough, the other way", 90, 5, 0, -1],
  ["short and slow", -30, 2, 0, 0],
  ["short but thrown", -30, 2, -0.6, 1],
  ["far but thrown back", -120, 2, 0.6, 0],
  ["mostly down", -90, 80, -0.6, 0],
  ["a tap that trembles", -10, 0, -1, 0],
])("where the month goes: %s", (_, dx, dy, velocity, way) => {
  expect(swipeWay(dx, dy, velocity)).toBe(way);
});

it.each([
  ["standing still: softly", 0, "0.15"],
  ["at the finger's speed", -1, "0.50"],
  ["never too abrupt", -9, "0.90"],
])("how it starts on letting go: %s", (_, velocity, start) => {
  expect(settleEase(-150, velocity, 300)).toBe(
    `cubic-bezier(0.25, ${start}, 0.3, 1)`,
  );
});

it("the month follows the finger all the way, with its neighbours beside it", () => {
  const s = board();
  expect(s.panes()).toEqual([]);
  s.send("onPointerDown", 300, 300, 0);
  s.send("onPointerMove", 290, 300, 16);
  expect(s.panes()).toEqual([
    [-1, true, "2026-12-01"],
    [1, true, "2027-02-01"],
  ]);
  s.send("onPointerMove", 90, 300, 200);
  expect(s.el.style.transform).toBe("translate3d(-200px, 0, 0)");
  // Halfway to a shorter month: what is below goes up along with it.
  expect(parseFloat(s.el.style.height)).toBeCloseTo(300 - 50 * (200 / 350));
});

it("letting go asks for the month at once and finishes the slide", () => {
  const s = board();
  s.swipe(-120);
  expect(m.push).toHaveBeenCalledExactlyOnceWith(
    "/calendario?month=2027-02&filtro=team",
    { scroll: false },
  );
  expect(s.motions).toHaveLength(1);
  const [from, to] = s.motions[0].frames;
  expect(from.transform).toBe("translate3d(-110px, 0, 0)");
  expect(to.transform).toBe(`translate3d(-${WIDTH}px, 0, 0)`);
  expect(s.motions[0].ms).toBeGreaterThan(100);
  // No arrow lights up, and the grid stays.
  expect(s.lit()).toBe(0);
  expect(s.title()).toBe("Enero de 2027");
  s.land();
  expect(s.el.style.transform).toBe("");
  expect(s.panes()).toEqual([]);
});

it("to the right it is the month before", () => {
  const s = board();
  s.swipe(120);
  expect(m.push.mock.lastCall![0]).toBe(
    "/calendario?month=2026-12&filtro=team",
  );
});

it.each([
  ["a short one goes back", -30, 0, {}, 1],
  ["a mostly vertical one is the page's", -30, 200, {}, 0],
  ["a mouse does nothing", -120, 0, { pointerType: "mouse" }, 0],
])("%s", (_, dx, dy, over, motions) => {
  const s = board();
  s.swipe(dx, dy, over);
  expect(m.push).not.toHaveBeenCalled();
  expect(s.motions).toHaveLength(motions);
  if (motions)
    expect(s.motions[0].frames[1].transform).toBe("translate3d(0px, 0, 0)");
});

it("a gesture the phone takes over goes back to its place", () => {
  const s = board();
  s.send("onPointerDown", 200, 300, 0);
  s.send("onPointerMove", 190, 300, 16);
  s.send("onPointerMove", 90, 300, 100);
  s.send("onPointerCancel", 90, 300, 110);
  s.send("onPointerUp", 90, 300, 120);
  expect(s.motions).toHaveLength(1);
  expect(s.motions[0].frames[1].transform).toBe("translate3d(0px, 0, 0)");
  expect(m.push).not.toHaveBeenCalled();
});

it("a second swipe does not wait for the first one to settle", () => {
  const s = board();
  s.swipe(-120);
  s.send("onPointerDown", 300, 300, 500);
  // Landed at once, and the grid keeps the finger.
  expect(s.el.style.transform).toBe("");
  expect(s.capture).toHaveBeenCalledWith(1);
  s.send("onPointerMove", 290, 300, 516);
  expect(s.panes()).toHaveLength(2);
});

it("with reduced motion it changes without sliding", () => {
  m.calm = true;
  const s = board();
  s.swipe(-120);
  expect(s.motions[0].ms).toBe(0);
  expect(m.push).toHaveBeenCalledOnce();
});
