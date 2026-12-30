import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The real form, driven by its own handlers: the state lives in this array and
// every tap renders again. Effects (reads of the chosen day) do not run.
const hooks = vi.hoisted(() => ({ cells: [] as unknown[], at: 0 }));
vi.mock("react", async (original) => {
  const cell = (first: unknown) => {
    const at = hooks.at++;
    if (!(at in hooks.cells))
      hooks.cells[at] = typeof first === "function" ? first() : first;
    return at;
  };
  return {
    ...(await original<typeof import("react")>()),
    useState: (first: unknown) => {
      const at = cell(first);
      return [
        hooks.cells[at],
        (next: unknown) => {
          hooks.cells[at] =
            typeof next === "function" ? next(hooks.cells[at]) : next;
        },
      ];
    },
    useRef: (first: unknown) => hooks.cells[cell({ current: first })],
    useEffect: () => undefined,
    useActionState: (_: unknown, first: unknown) => [
      hooks.cells[cell(first)],
      vi.fn(),
      false,
    ],
  };
});
vi.mock("@/components/ui/confirm-dialog", () => ({
  useConfirm: () => [null, vi.fn()],
}));
// The tour has its own tests; its hooks need a real renderer.
vi.mock("@/components/tour/new-meeting-tour", () => ({
  useNewMeetingTour: () => ({
    start: vi.fn(),
    leave: vi.fn(),
    offer: false,
  }),
}));
vi.mock("@/components/form-feedback", () => ({
  useFormFeedback: () => ({
    ref: { current: null },
    attrs: () => ({}),
    error: () => null,
  }),
}));
vi.mock("@/app/(interno)/cronograma/nueva/preview-actions", () => ({
  creationPreview: vi.fn(),
  meetingsOnDay: vi.fn(),
  takenMeetingDates: vi.fn(),
}));
vi.mock("@/app/(interno)/cronograma/actions", () => ({
  createMeeting: vi.fn(),
  baseAnswerSummary: vi.fn(),
  worshipDayOffer: vi.fn(),
}));
vi.mock("@/lib/rehearsal-actions", () => ({ createTeamRehearsal: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: vi.fn(),
  unstable_rethrow: vi.fn(),
}));
import { NewMeetingForm } from "@/components/editor/new-meeting-form";
import { NewMeetingOptions } from "@/components/editor/new-meeting-options";
import { NewMeetingSource } from "@/components/editor/new-meeting-source";
import { NewMeetingTeams } from "@/components/editor/new-meeting-teams";

type Props = Record<string, unknown> & { children?: ReactNode };
const isElement = (node: unknown): node is ReactElement<Props> =>
  !!node && typeof node === "object" && "props" in node;
// The sections of the form live in their own files: they are read as part of it.
const sections: unknown[] = [
  NewMeetingOptions,
  NewMeetingSource,
  NewMeetingTeams,
];
const nodes = (node: ReactNode): ReactElement<Props>[] =>
  Array.isArray(node)
    ? node.flatMap(nodes)
    : isElement(node)
      ? sections.includes(node.type)
        ? nodes((node.type as (props: Props) => ReactNode)(node.props))
        : [node, ...nodes(node.props.children)]
      : [];
const text = (node: ReactNode): string =>
  Array.isArray(node)
    ? node.map(text).join("")
    : isElement(node)
      ? text(node.props.children)
      : typeof node === "string" || typeof node === "number"
        ? String(node)
        : "";

const blank = {
  from: "Culto de ejemplo",
  when: "dom 10:30",
  date: "2027-01-03",
  startLocalTime: "10:30",
  teamIds: ["mus", "son"],
};
const usual = {
  id: "u",
  name: "Ensayo habitual",
  weekdays: [3],
  startLocalTime: "20:00",
  teamIds: ["son"],
};
let props: Parameters<typeof NewMeetingForm>[0];
const tree = () => {
  hooks.at = 0;
  return nodes(NewMeetingForm(props));
};
const button = (name: string) =>
  tree().find((n) => n.props.onClick && text(n).startsWith(name));
const tap = (name: string) => {
  const found = button(name);
  if (!found) throw new Error(`No button «${name}»`);
  (found.props.onClick as () => void)();
};
const field = (name: string) => {
  const found = tree().find((n) => n.props.name === name);
  if (!found) throw new Error(`No field «${name}»`);
  return found.props;
};
const type = (name: string, value: string) =>
  (field(name).onChange as (e: unknown) => void)({ target: { value } });
const notes = () =>
  tree()
    .filter((n) => n.type === "p" && /según «|^Los de «/.test(text(n)))
    .map(text);

beforeEach(() => {
  hooks.cells = [];
  props = {
    types: [],
    series: [],
    templates: [],
    bases: [usual],
    teams: [
      { id: "mus", name: "Música" },
      { id: "son", name: "Sonido" },
      { id: "str", name: "Stream" },
    ],
    blank,
  };
});

describe("«En blanco» on the form", () => {
  it("fills date, time and teams, says from where, and leaves the title", () => {
    tap("En blanco");
    expect(field("date").value).toBe("2027-01-03");
    expect(field("startLocalTime").value).toBe("10:30");
    expect(field("teamIds").value).toEqual(["mus", "son"]);
    expect(field("title").value).toBe("");
    expect(notes()).toEqual([
      "Próxima fecha libre, según «Culto de ejemplo» (dom 10:30).",
      "Los de «Culto de ejemplo».",
    ]);
  });

  it("a day of the calendar is kept, and only the time is proposed", () => {
    props.defaultDate = "2027-03-10";
    tap("En blanco");
    expect(field("date").value).toBe("2027-03-10");
    expect(field("startLocalTime").value).toBe("10:30");
    expect(notes()[0]).toBe("Hora, según «Culto de ejemplo» (dom 10:30).");
  });

  it.each([
    ["date", "2027-01-04"],
    ["startLocalTime", "11:00"],
  ])("changing %s removes its note", (name, value) => {
    tap("En blanco");
    type(name, value);
    expect(notes()).toEqual(["Los de «Culto de ejemplo»."]);
  });

  it("another selection removes the note of the teams", () => {
    tap("En blanco");
    (field("teamIds").onChange as (ids: string[]) => void)(["mus", "str"]);
    expect(notes()).toHaveLength(1);
    expect(button("Desmarcar todos")).toBeDefined();
  });

  it("«Desmarcar todos» empties the teams and goes away", () => {
    tap("En blanco");
    tap("Desmarcar todos");
    expect(field("teamIds").value).toEqual([]);
    expect(button("Desmarcar todos")).toBeUndefined();
    expect(notes()).toHaveLength(1);
  });

  it("without a free date it never says there is one", () => {
    props.blank = { ...blank, date: "" };
    tap("En blanco");
    expect(field("date").value).toBe("");
    expect(notes()).toEqual(["Los de «Culto de ejemplo»."]);
  });

  it("without a proposal it starts empty at 10:00", () => {
    props.blank = null;
    tap("En blanco");
    expect(field("date").value).toBe("");
    expect(field("startLocalTime").value).toBe("10:00");
    expect(field("teamIds").value).toEqual([]);
    expect(notes()).toEqual([]);
  });

  it("a usual meeting picked afterwards keeps nothing of the proposal", () => {
    tap("En blanco");
    tap("Ensayo habitual");
    expect(field("startLocalTime").value).toBe("20:00");
    expect(field("teamIds").value).toEqual(["son"]);
    expect(notes()).toEqual([]);
    expect(button("Desmarcar todos")).toBeUndefined();
  });
});
