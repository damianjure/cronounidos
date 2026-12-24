import { canLeaveWhenStep } from "@/lib/new-meeting";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  context: vi.fn(),
  rpc: vi.fn(),
  redirect: vi.fn(),
  source: vi.fn(),
}));
vi.mock("@/app/(interno)/cronograma/nueva/preview-actions", () => ({
  creationPreview: vi.fn(),
  meetingsOnDay: vi.fn(),
}));
vi.mock("@/lib/editor/server", () => ({
  editorContext: m.context,
  meetingEditorContext: m.context,
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
vi.mock("@/lib/rehearsal-actions", () => ({ createTeamRehearsal: vi.fn() }));

import { createMeeting } from "@/app/(interno)/cronograma/actions";
import { NewMeetingForm } from "@/components/editor/new-meeting-form";
import {
  proposedBlank,
  latestPerMeeting,
  proposedBaseDate,
  proposedCopyDate,
} from "@/lib/new-meeting";

// Armar la reunión, tanda 4 (design approved 12/12/2026).
describe("proposed date", () => {
  // 2029-11-07 is a Wednesday.
  const today = "2029-11-07";
  it("a usual meeting proposes its next day, today included", () => {
    expect(proposedBaseDate([0], today)).toBe("2029-11-11");
    expect(proposedBaseDate([0, 3], today)).toBe("2029-11-07");
  });
  it("a copy proposes one week later, or the next same weekday", () => {
    expect(proposedCopyDate("2029-11-04", today)).toBe("2029-11-11");
    expect(proposedCopyDate("2029-10-07", today)).toBe("2029-11-11");
  });
});

it("lists the latest of each, by usual meeting and else by title", () => {
  const row = (id: string, date: string, title: string, baseId?: string) => ({
    id,
    date,
    title,
    startLocalTime: "10:00",
    baseId: baseId ?? null,
  });
  expect(
    latestPerMeeting(
      [
        row("1", "2029-11-04", "Culto 4 nov", "b"),
        row("2", "2029-11-11", "Culto 11 nov", "b"),
        row("3", "2029-10-01", "Oración"),
        row("4", "2029-10-08", " oración "),
      ],
      "2029-12-01",
    ).map((r) => r.id),
  ).toEqual(["2", "4"]);
  // A date ahead never hides the previous one, and only-ahead goes last.
  expect(
    latestPerMeeting(
      [
        row("next", "2029-11-18", "Culto", "b"),
        row("last", "2029-11-04", "Culto", "b"),
        row("later", "2029-12-02", "Vigilia"),
        row("soon", "2029-11-25", "Vigilia"),
        row("today", "2029-11-07", "Oración"),
      ],
      "2029-11-07",
    ).map((r) => r.id),
  ).toEqual(["today", "last", "soon"]);
});

describe("the four cards", () => {
  const render = (props: object = {}) =>
    renderToStaticMarkup(
      h(NewMeetingForm, {
        types: [],
        series: [],
        templates: [],
        ...props,
      }),
    );
  it("offers only what exists", () => {
    const html = render();
    // No «Paso N de M» before a way was chosen.
    expect(html).not.toContain("Paso 1 de 3");
    expect(html).toContain("¿Desde dónde arrancás?");
    expect(html).toContain("En blanco");
    expect(html).not.toContain("Copiar una reunión");
    expect(html).not.toContain("Actividades y puestos");
  });
  it("shows the usual meetings open and the other cards", () => {
    const html = render({
      templates: [{ id: "p", name: "Domingo completo" }],
      previous: [
        {
          id: "m",
          title: "Culto",
          date: "2029-11-04",
          startLocalTime: "10:00",
          baseId: null,
        },
      ],
      bases: [
        { id: "b", name: "Dominical", weekdays: [0], startLocalTime: "10:00" },
      ],
    });
    expect(html).toContain("Copiar una reunión");
    expect(html).not.toContain("Copiar la anterior");
    expect(html).toContain("Trae actividades, puestos y personas");
    expect(html).toContain("Título, equipos y plantilla");
    expect(html).toContain("Dominical");
    expect(html).toContain("Actividades y puestos");
  });
});

const source = "11111111-1111-4111-8111-111111111111";
const copy = "22222222-2222-4222-8222-222222222222";
const base = "33333333-3333-4333-8333-333333333333";
const team = "44444444-4444-4444-8444-444444444444";
const snapshot = {
  meetingId: copy,
  version: 1,
  revisionId: null,
  publishedRevisionId: null,
  metadata: {
    title: "Culto",
    date: "2029-11-11",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  },
  blocks: [],
};
function form(extra: Record<string, string> = {}) {
  const data = new FormData();
  for (const [k, v] of Object.entries({
    title: "Culto",
    date: "2029-11-11",
    startLocalTime: "10:00",
    ...extra,
  }))
    data.set(k, v);
  return data;
}
function session() {
  const chain: Record<string, unknown> = {};
  for (const name of ["select", "eq", "neq", "in", "order"])
    chain[name] = () => chain;
  chain.maybeSingle = m.source;
  // No other meeting of that usual meeting on the day.
  chain.limit = async () => ({ data: [], error: null });
  m.context.mockResolvedValue({
    orgId: "org",
    client: { rpc: m.rpc, from: () => chain },
  });
}
beforeEach(() => {
  vi.resetAllMocks();
  session();
  m.source.mockResolvedValue({
    data: {
      meeting_type_id: null,
      series_id: null,
      timezone: "America/Argentina/Buenos_Aires",
    },
    error: null,
  });
});

describe("copying the previous meeting", () => {
  it("copies with the chosen options and opens the draft", async () => {
    m.rpc.mockImplementation(async (name: string) =>
      name === "meeting_time_overlaps"
        ? { data: [], error: null }
        : { data: snapshot, error: null },
    );
    await createMeeting(
      { message: "" },
      form({ copySource: source, copy_structure: "on", copy_songs: "on" }),
    );
    expect(m.rpc).toHaveBeenCalledWith("copy_meeting_once", {
      p_org: "org",
      p_request: expect.any(String),
      p_source: source,
      p_metadata: expect.objectContaining({ date: "2029-11-11" }),
      p_options: {
        structure: true,
        responsibles: false,
        songs: true,
        announcements: false,
        notes: false,
        resources: false,
      },
    });
    expect(m.redirect).toHaveBeenCalledWith(`/cronograma/${copy}?creada=1`);
  });

  it("warns about another meeting at that time and copies nothing", async () => {
    m.rpc.mockResolvedValue({
      data: [
        { id: copy, title: "Otra", starts_at: "10:00", kind: "identical" },
      ],
      error: null,
    });
    expect(
      await createMeeting({ message: "" }, form({ copySource: source })),
    ).toMatchObject({ fieldErrors: { overlap: "overlap", see: copy } });
    expect(m.rpc).not.toHaveBeenCalledWith(
      "copy_meeting_once",
      expect.anything(),
    );
  });
});

it("a weekly series keeps the usual meeting and the teams", async () => {
  m.rpc.mockResolvedValue({ data: ["a", "b"], error: null });
  await createMeeting(
    { message: "" },
    form({ repeatUntil: "2029-11-18", baseId: base, teamIds: team }),
  );
  expect(m.rpc).toHaveBeenCalledWith(
    "create_meeting_series_once",
    expect.objectContaining({
      p_base: base,
      p_teams: [team],
      p_dates: ["2029-11-11", "2029-11-18"],
    }),
  );
});

describe("leaving the «¿Cuándo?» step", () => {
  const field = (valid: boolean) => {
    const details = { open: false };
    return {
      details,
      reported: 0,
      checkValidity: () => valid,
      reportValidity() {
        this.reported += 1;
        return valid;
      },
      closest: () => details,
    };
  };
  const form = (fields: Record<string, unknown>) =>
    ({
      elements: { namedItem: (name: string) => fields[name] ?? null },
    }) as unknown as HTMLFormElement;

  it("stays and shows an invalid repeat date, opening its fold", () => {
    const repeatUntil = field(false);
    expect(
      canLeaveWhenStep(
        form({
          date: field(true),
          startLocalTime: field(true),
          repeatUntil,
        }),
      ),
    ).toBe(false);
    expect(repeatUntil.details.open).toBe(true);
    expect(repeatUntil.reported).toBe(1);
  });

  it("moves on when everything is valid", () => {
    expect(
      canLeaveWhenStep(
        form({ date: field(true), startLocalTime: field(true) }),
      ),
    ).toBe(true);
  });
});

describe("«En blanco» proposes from the last meeting (24/12/2026)", () => {
  const last = {
    id: "m",
    title: "Culto de ejemplo",
    date: "2026-12-20",
    startLocalTime: "18:30",
    baseId: null,
  };

  it("takes the next same weekday and its time, never the title", () => {
    expect(proposedBlank(last, [last.date], "2026-12-24")).toEqual({
      from: "Culto de ejemplo",
      when: "dom 18:30",
      date: "2026-12-27",
      startLocalTime: "18:30",
    });
  });

  it("skips the days that already have a meeting", () => {
    expect(
      proposedBlank(last, ["2026-12-27", "2027-01-03"], "2026-12-24")?.date,
    ).toBe("2027-01-10");
  });

  it("a long past meeting never proposes a day already gone", () => {
    expect(
      proposedBlank({ ...last, date: "2026-11-01" }, [], "2026-12-24")?.date,
    ).toBe("2026-12-27");
  });

  it("without a previous meeting there is nothing to propose", () => {
    expect(proposedBlank(undefined, [], "2026-12-24")).toBeNull();
  });
});
