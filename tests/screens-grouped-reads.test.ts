import { readFileSync } from "node:fs";
import { beforeEach, expect, it, vi } from "vitest";

// Each trip to the database costs the same wait whatever it asks, so a screen
// is as slow as its longest chain of reads. These screens asked one thing at a
// time (26/12/2026). The clock below moves one tick per trip: a read that waits
// for another without needing it makes the screen take more ticks.
const m = vi.hoisted(() => ({
  access: vi.fn(),
  nav: vi.fn(),
  session: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({
  accessContext: m.access,
  requireAccess: m.access,
  enforceProfileGate: vi.fn(),
}));
vi.mock("@/lib/nav-context", () => ({ loadNavContext: m.nav }));
vi.mock("@/lib/supabase/server", () => ({ serverClient: m.session }));
vi.mock("@/lib/supabase/public", () => ({ publicClient: m.session }));
vi.mock("@/lib/rehearsal-meeting", () => ({
  loadMyResponsibleTeams: () => {
    started.push({ name: "my-responsible-teams", at: tick });
    return trip([]);
  },
}));
vi.mock("@/app/(interno)/cronograma/actions", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
  notFound: () => {
    throw new Error("not-found");
  },
  unstable_rethrow: () => {},
}));
import Home from "../src/app/page";
import Account from "../src/app/cuenta/page";
import Calendar from "../src/app/(interno)/calendario/page";
import Team from "../src/app/(interno)/mi-area/equipo/page";
import { loadAreaPage } from "../src/lib/area-page-load";
import { loadMeetingNav } from "../src/lib/meeting-nav";
import { loadTeamNotes } from "../src/lib/staffing/team-notes-board";
import Person from "../src/app/(interno)/personas/[id]/page";
import Schedule from "../src/app/(interno)/cronograma/page";

const id = "60000000-0000-4000-8000-000000000001";
let started: { name: string; at: number }[] = [];
let tick = 0;
let waiting: (() => void)[] = [];

/** Answers when every read already on its way has been sent. */
function trip<T>(value: T): Promise<T> {
  return new Promise((resolve) => {
    if (!waiting.length)
      setTimeout(() => {
        const round = waiting;
        waiting = [];
        tick += 1;
        round.forEach((go) => go());
      }, 5);
    waiting.push(() => resolve(value));
  });
}
const rows: Record<string, unknown> = {};
function read(name: string) {
  const query: Record<string, unknown> = {};
  for (const step of [
    "select",
    "eq",
    "in",
    "is",
    "not",
    "neq",
    "gt",
    "gte",
    "lte",
    "lt",
    "or",
    "ilike",
  ])
    query[step] = () => query;
  for (const step of ["order", "limit", "range", "maybeSingle", "single"])
    query[step] = () => query;
  query.then = (ok: (v: unknown) => unknown, no: (e: unknown) => unknown) => {
    started.push({ name, at: tick });
    return trip({ data: rows[name] ?? null, error: null }).then(ok, no);
  };
  return query;
}
const client = {
  rpc: (name: string) => read(name),
  from: (table: string) => read(table),
};

beforeEach(() => {
  started = [];
  tick = 0;
  waiting = [];
  for (const key of Object.keys(rows)) delete rows[key];
  m.session.mockReturnValue(client);
  m.nav.mockImplementation(() => {
    started.push({ name: "nav", at: tick });
    return trip({ admin: false, areas: [], programLevel: null });
  });
  m.access.mockImplementation(async () => ({
    state: "approved",
    orgId: "org",
    user: { id: "u", email: "ana@example.test", app_metadata: {} },
    client,
  }));
});
const rounds = () => new Set(started.map((r) => r.at)).size;
const search = (value: Record<string, string> = {}) => ({
  searchParams: Promise.resolve(value),
});

it("the public agenda needs two rounds, whatever follows the next meeting", async () => {
  const day = (n: number) => new Date(Date.now() + n * 86_400_000);
  rows.public_agenda = [1, 2, 3].map((n) => ({
    meeting_id: id.slice(0, -1) + n,
    activity: "Alabanza",
    starts_at: day(n).toISOString(),
    duration_seconds: 3600,
    timezone: "America/Argentina/Buenos_Aires",
    sort_order: 0,
    is_free: false,
  }));
  await Home(search());
  expect(started.map((r) => r.name)).toContain("public_meeting_place");
  expect(
    started.filter((r) => r.name === "public_meeting_header"),
  ).toHaveLength(3);
  expect(rounds()).toBe(2);
});

it("«Mi cuenta» needs two rounds", async () => {
  rows.profiles = {
    first_name: "Ana",
    person_id: "p",
    avatar_path: null,
    profile_completed_at: "x",
  };
  await Account(search());
  expect(started.map((r) => r.name)).toContain("my_mail_muted");
  expect(rounds()).toBeLessThanOrEqual(2);
});

it("«Reuniones · Calendario» needs two rounds", async () => {
  rows.calendar_overview = { meetings: [], upcoming: [] };
  await Calendar(search({ month: "2029-11" }));
  expect(started.map((r) => r.name)).toEqual(
    expect.arrayContaining(["my_assignment_calendar", "my-responsible-teams"]),
  );
  expect(rounds()).toBe(2);
});

it("«Reuniones» asks for the list without waiting for one's own meetings", async () => {
  rows.my_assignment_calendar = [];
  await Schedule(search());
  expect(started.map((r) => r.name)).toContain("my_assignment_calendar");
  expect(started.find((r) => r.name === "meeting_list")?.at).toBe(0);
});

it("«Mi equipo» needs three rounds: teams, formations and the rest", async () => {
  rows.list_manageable_teams = [
    {
      teamId: id,
      name: "Sonido",
      areaKey: null,
      programManaged: false,
      hasResponsible: false,
    },
  ];
  rows.list_area_team = {
    members: [],
    candidates: [],
    canManageMembers: false,
    canNameResponsible: false,
    isProgramTeam: false,
  };
  rows.team_invite_accounts = [];
  await Team(search());
  expect(started.map((r) => r.name)).toContain("team_invite_accounts");
  expect(rounds()).toBe(3);
});

it("a person's page needs five rounds at most for Admin", async () => {
  rows.can_view_people = true;
  rows.has_permission = true;
  rows.people = { id, first_name: "Ana", last_name: "Pérez", active: true };
  rows.teams = [{ id, name: "Sonido", active: true, area_key: null }];
  rows.profiles = [{ user_id: "u2", approved_at: "x" }];
  rows.memberships = [{ user_id: "u2", status: "approved" }];
  await Person({ params: Promise.resolve({ id }), ...search() });
  expect(started.map((r) => r.name)).toContain("area_roles");
  expect(rounds()).toBeLessThanOrEqual(5);
});

it("«Mi área» needs three rounds: teams and meetings, the team, its notes", async () => {
  m.nav.mockImplementation(() => {
    started.push({ name: "nav", at: tick });
    return trip({
      admin: true,
      programLevel: null,
      areas: [{ teamId: id, name: "Sonido", level: "responsible" }],
    });
  });
  rows.teams = [{ id, name: "Sonido", area_key: null }];
  rows.meeting_list = [1, 2].map((n) => ({
    id: id.slice(0, -1) + n,
    title: "Culto ficticio",
    date: "2099-01-0" + n,
    status: "published",
  }));
  rows.meeting_teams = [{ meeting_id: id.slice(0, -1) + 2 }];
  rows.list_team_join_requests = [
    { id, personName: "Ana Ficticia", teamName: "Sonido" },
  ];
  const loaded = await loadAreaPage(await m.access(), {});
  expect(loaded?.meeting?.id).toBe(id.slice(0, -1) + 2);
  expect(loaded?.waitingRequests).toBe(1);
  expect(started.map((r) => r.name)).toContain("list_team_person_requests");
  expect(rounds()).toBeLessThanOrEqual(3);
});

it("the tabs of a meeting need two rounds, the live state included", async () => {
  const signedIn = await m.access();
  m.access.mockImplementation(async () => ({ ...signedIn, orgId: id }));
  rows.meeting_list = {
    org_id: id,
    title: "Culto ficticio",
    date: "2099-01-02",
    status: "published",
    published_revision_id: "r",
    start_local_time: "10:00:00",
  };
  for (const name of [
    "can_edit_meetings",
    "can_share_program",
    "can_staff_meeting",
  ])
    rows[name] = true;
  rows.team_note_editor_teams = [];
  const nav = await loadMeetingNav(id);
  expect(nav.kind).toBe("loaded");
  expect(started.map((r) => r.name)).toContain("meeting_live_state");
  expect(rounds()).toBe(2);
});

it("the content of a team needs two rounds, and nobody else's names without permission", async () => {
  rows.get_team_block_notes = {
    meetingId: id,
    version: 1,
    title: "Culto ficticio",
    blocks: [],
  };
  rows.teams = { name: "Sonido" };
  rows.has_permission = false;
  const notes = await loadTeamNotes(await m.access(), id, id);
  expect(notes?.teamName).toBe("Sonido");
  expect(rounds()).toBe(2);
  expect(started.map((r) => r.name)).not.toContain(
    "get_team_block_responsibles",
  );
});

it("the screens of a meeting start their tabs before their own reads", () => {
  for (const screen of [
    "editor-content.tsx",
    "ver/consultation.tsx",
    "en-vivo/page.tsx",
    "cierre/page.tsx",
  ]) {
    const src = readFileSync(
      `src/app/(interno)/cronograma/[id]/${screen}`,
      "utf8",
    );
    const warmed = src.indexOf("warmTabs(id");
    expect(warmed, screen).toBeGreaterThan(-1);
    expect(warmed, screen).toBeLessThan(src.indexOf("await Promise.all("));
  }
});

it("Personas starts them once the meeting is known to be visible", () => {
  // Someone else's meeting asks nothing else (meeting-moments.test.ts).
  const src = readFileSync(
    "src/app/(interno)/cronograma/[id]/personas/page.tsx",
    "utf8",
  );
  const warmed = src.indexOf("warmTabs(id);");
  const checked = src.indexOf("renderLoadProblem(outcome)");
  expect(checked).toBeGreaterThan(-1);
  expect(warmed).toBeGreaterThan(checked);
  expect(warmed).toBeLessThan(src.indexOf("await Promise.all(", checked));
});
