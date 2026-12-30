import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement as h, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

// A parallel program from the screens of its main meeting to its own live, with
// the session answering what the database answers to each person.
const m = vi.hoisted(() => ({ access: vi.fn(), editor: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  unstable_rethrow: () => {},
}));
vi.mock("@/lib/auth", () => ({
  accessContext: m.access,
  requireAccess: m.access,
}));
vi.mock("@/lib/meeting-origin", () => ({
  meetingOrigin: async (_id: string, volver?: string) => volver,
}));
vi.mock("@/lib/agenda/server", () => ({
  loadAgenda: async () => ({
    title: "Reunión",
    date: "2026-12-29",
    status: "published",
    blocks: [],
    viewer: null,
    canEdit: false,
    draft: false,
  }),
}));
vi.mock("@/lib/meeting-facts", async (original) => ({
  ...(await original<object>()),
  loadMeetingFacts: async () => ({ durationSeconds: null, series: null }),
}));
vi.mock("@/lib/rehearsal-meeting", () => ({
  loadRehearsalInfo: async () => null,
}));
vi.mock("@/components/meeting/warm-tabs", () => ({
  warm: () => {},
  warmTabs: () => {},
}));
vi.mock("@/components/meeting/meeting-nav", () => ({ MeetingNav: () => null }));
vi.mock("@/components/meeting/programa-team-content", () => ({
  ProgramaTeamContent: () => null,
  loadTeamContentRows: async () => [],
}));
vi.mock("@/components/agenda/scoped-agenda", () => ({
  ScopedAgenda: () => null,
}));
vi.mock("@/components/agenda/print-sheet", () => ({
  PrintButton: () => null,
  PrintSheet: () => null,
}));
vi.mock("@/app/(interno)/cronograma/[id]/actions", () => ({
  addParallelProgram: vi.fn(),
}));
vi.mock("@/lib/live-actions", () => ({ readLive: vi.fn() }));
vi.mock("@/components/live/live-follow", () => ({ LiveFollow: () => null }));
vi.mock("@/components/editor/meeting-editor", () => ({
  MeetingEditor: (props: { backLink: ReactNode; liveAction?: ReactNode }) => {
    m.editor(props);
    return h("div", null, props.backLink, props.liveAction);
  },
}));
vi.mock("@/lib/editor/server", async (original) => ({
  ...(await original<object>()),
  canEditMeetings: async () => true,
  loadSnapshot: async () => ({
    meetingId: "m",
    metadata: { date: "2026-12-29" },
  }),
  loadCatalog: async () => ({ blockTypes: [], messages: [] }),
}));
vi.mock("@/lib/editor/last-minutes", () => ({
  loadLastSeconds: async () => new Map(),
}));
import { EditorContent } from "@/app/(interno)/cronograma/[id]/editor-content";
import { Consultation } from "@/app/(interno)/cronograma/[id]/ver/consultation";
import EnVivo from "@/app/(interno)/cronograma/[id]/en-vivo/page";

const MAIN = "11111111-1111-4111-8111-111111111111";
const CHILD = "22222222-2222-4222-8222-222222222222";
const ORG = "88888888-8888-4888-8888-888888888888";
const ok = (data: unknown) => ({ data, error: null });
const forbidden = { data: null, error: { message: "Forbidden" } };
const workshop = {
  id: CHILD,
  title: "Taller infantil",
  startLocalTime: "18:51",
  status: "published",
};
type Live = { status: string; canOperate: boolean; canLead: boolean };

/** One person: what `parallel_programs` tells them and what they may operate. */
function session({
  others = 0,
  serves = false,
  sees = true,
  live = { status: "ready", canOperate: false, canLead: false },
}: {
  others?: number;
  serves?: boolean;
  sees?: boolean;
  live?: Live | null;
}) {
  const rpc = vi.fn(async (name: string, args?: Record<string, unknown>) => {
    if (name === "parallel_programs")
      return args?.p_parent === MAIN
        ? ok({ programs: sees ? [workshop] : [], others })
        : forbidden;
    if (name === "my_assignment_calendar")
      return ok(serves ? [{ meeting_id: CHILD }] : []);
    if (name === "team_note_editor_teams") return ok([]);
    if (name === "get_live_snapshot") return live ? ok(live) : forbidden;
    return ok(name.startsWith("can_") || name === "has_permission");
  });
  const from = (table: string) => {
    let id: unknown;
    const query = {
      select: () => query,
      gte: async () => ok([]),
      in: async () =>
        ok(
          table === "meeting_live_state" && live && live.status !== "ready"
            ? [{ meeting_id: CHILD, status: live.status }]
            : [],
        ),
      eq: (column: string, value: unknown) => {
        if (column === "id") id = value;
        return query;
      },
      maybeSingle: async () => {
        if (table === "meetings")
          return ok({ parent_meeting_id: id === CHILD && sees ? MAIN : null });
        // A parallel program is not in the list of meetings.
        if (table === "meeting_list" && id === MAIN)
          return ok({
            org_id: ORG,
            title: "Reunión con niños",
            date: "2026-12-29",
            status: "published",
            published_revision_id: "r",
          });
        return ok(null);
      },
    };
    return query;
  };
  m.access.mockResolvedValue({
    state: "approved",
    user: { id: "user-1" },
    orgId: ORG,
    client: { rpc, from },
  });
}
const html = (node: ReactNode) =>
  renderToStaticMarkup(node).replaceAll("<!-- -->", "");
const consult = async (id: string) =>
  html(await Consultation({ id, query: {} }));
const edit = async (id: string) => html(await EditorContent({ id, query: {} }));
const lead = { canOperate: true, canLead: true };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("from the main meeting", () => {
  it("who serves in the workshop finds it, and from there its live", async () => {
    session({
      serves: true,
      live: { status: "running", canOperate: false, canLead: false },
    });
    const main = await consult(MAIN);
    expect(main).toContain("A la misma hora");
    expect(main).toContain(`href="/cronograma/${CHILD}"`);
    expect(main).toContain("Servís acá · En curso");
    expect(await consult(CHILD)).toMatch(
      new RegExp(`href="/en-vivo/${CHILD}"[^>]*>Ver en vivo<`),
    );
  });
  it("who takes no part reads that something is on, never its name", async () => {
    session({ sees: false, others: 1 });
    const main = await consult(MAIN);
    expect(main).toContain("Otra actividad en curso");
    expect(main).not.toContain("Taller");
    expect(main).not.toContain(CHILD);
  });
  it("a meeting with nothing at the same time says nothing", async () => {
    session({ sees: false });
    expect(await consult(MAIN)).not.toContain("A la misma hora");
  });
  it("Coordinación gets to the live of the workshop in two taps", async () => {
    session({ live: { status: "ready", ...lead } });
    expect(await edit(MAIN)).toContain(`href="/cronograma/${CHILD}"`);
    expect(await edit(CHILD)).toMatch(
      new RegExp(`href="/en-vivo/${CHILD}"[^>]*>Iniciar en vivo<`),
    );
  });
});

describe("in the parallel program", () => {
  it("«‹» goes back to the main meeting, by its name", async () => {
    session({ live: { status: "ready", ...lead } });
    for (const screen of [await edit(CHILD), await consult(CHILD)])
      expect(screen).toMatch(
        new RegExp(`href="/cronograma/${MAIN}"[^>]*>.*Reunión con niños`),
      );
  });
  it("is cancelled from its editor until its live starts", async () => {
    const cancellable = async (live: Live | null, id = CHILD) => {
      session({ live });
      m.editor.mockClear();
      await edit(id);
      return m.editor.mock.calls[0][0].cancellable;
    };
    expect(await cancellable({ status: "ready", ...lead })).toBeTruthy();
    // A draft has no live to read.
    expect(await cancellable(null)).toBeTruthy();
    expect(await cancellable({ status: "running", ...lead })).toBeNull();
    // The main one keeps doing it from the list of meetings.
    expect(await cancellable({ status: "ready", ...lead }, MAIN)).toBeNull();
  });
  it("«Reunión» in its console comes back to it instead of a 404", async () => {
    const open = (id: string) => EnVivo({ params: Promise.resolve({ id }) });
    session({ live: { status: "running", ...lead } });
    await expect(open(CHILD)).rejects.toThrow(`redirect:/cronograma/${CHILD}`);
    // Out of reach: the same answer as a meeting that does not exist.
    session({ sees: false });
    await expect(open(CHILD)).rejects.toThrow("NOT_FOUND");
  });
});
