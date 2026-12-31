import { beforeEach, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({
  access: vi.fn(),
  agenda: vi.fn(),
  draft: vi.fn(),
  rpc: vi.fn(),
  tasks: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
vi.mock("@/lib/agenda/server", () => {
  class MeetingHiddenError extends Error {}
  return { MeetingHiddenError, loadAgenda: m.agenda };
});
vi.mock("@/lib/agenda/led-draft", () => ({ loadLedDraft: m.draft }));

import {
  deskBlocks,
  deskMissing,
  hourMarks,
  ownRuns,
  weekLabel,
  type DeskMeeting,
} from "@/lib/meeting-desk";
import { deskPosts } from "@/lib/meeting-desk-load";
import { DeskDetail } from "@/components/meeting/meeting-desk";
import { MeetingHiddenError } from "@/lib/agenda/server";
import { GET } from "@/app/api/reuniones/[id]/route";
import { GET as strips } from "@/app/api/reuniones/tiras/route";
import type { AgendaBlock } from "@/lib/agenda/model";
import type { MatrixRow } from "@/lib/staffing/coverage";
import { readFileSync } from "node:fs";

const ID = "11111111-1111-4111-8111-111111111111";
const post = (
  roleName: string,
  status: MatrixRow["status"],
  over: Partial<MatrixRow> = {},
): MatrixRow => ({
  meetingId: ID,
  teamId: ID,
  teamName: "Música",
  roleId: ID,
  roleName,
  priority: "required",
  status,
  ...over,
});
const block = (over: Partial<AgendaBlock> = {}) =>
  ({
    id: "b",
    name: "Alabanza",
    start: "10:00",
    durationSeconds: 600,
    header: false,
    free: false,
    teams: [],
    people: [],
    sections: [],
    relevance: null,
    ...over,
  }) as unknown as AgendaBlock;
const agenda = (over = {}) => ({
  title: "Domingo",
  date: "2027-01-03",
  status: "published",
  draft: false,
  hasDraft: false,
  canEdit: false,
  wholeMeeting: false,
  blocks: [block({ relevance: "mine" } as Partial<AgendaBlock>)],
  ...over,
});

// The overdue tasks: every filter returns the same query, the last one answers.
const tasksQuery: Record<string, unknown> = { order: m.tasks };
for (const step of ["select", "eq", "lt"]) tasksQuery[step] = () => tasksQuery;

beforeEach(() => {
  vi.clearAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc, from: () => tasksQuery },
  });
  m.rpc.mockResolvedValue({ data: [], error: null });
  m.tasks.mockResolvedValue({ data: [], error: null });
});

const read = async (id = ID) => {
  const response = await GET(new Request("http://x"), {
    params: Promise.resolve({ id }),
  });
  return { status: response.status, body: await response.json() };
};

it("the band keeps what takes time: titles and empty activities are out", () => {
  expect(
    deskBlocks([
      block({ id: "title", header: true } as Partial<AgendaBlock>),
      block({ id: "zero", durationSeconds: 0 } as Partial<AgendaBlock>),
      block({ id: "real" } as Partial<AgendaBlock>),
    ]).map((b) => b.id),
  ).toEqual(["real"]);
});

it("consecutive activities of the reader share one mark", () => {
  const mine = [true, true, false, true].map((value) => ({ mine: value }));
  expect(ownRuns(mine)).toEqual([
    { from: 0, span: 2 },
    { from: 3, span: 1 },
  ]);
  expect(ownRuns([{ mine: false }])).toEqual([]);
  // A post of the whole meeting is one line over all of it.
  expect(ownRuns([{ mine: false }, { mine: true }], true)).toEqual([
    { from: 0, span: 2 },
  ]);
});

it("hours that would run together are not written", () => {
  const seconds = (...values: number[]) => values.map((s) => ({ seconds: s }));
  expect(hourMarks(seconds(50, 2, 48))).toEqual([0, 1]);
  // Too near the end time, which always shows.
  expect(hourMarks(seconds(95, 5))).toEqual([0]);
});

it("names the week, also across two months and years", () => {
  expect(weekLabel("2027-01-03", "2026-12-30")).toBe("Esta semana");
  expect(weekLabel("2027-01-04", "2026-12-30")).toBe("Del 4 al 10 de enero");
  expect(weekLabel("2026-12-30", "2027-01-20")).toBe(
    "Del 28 de diciembre al 3 de enero",
  );
});

it("«Qué falta» tells nobody, «no puedo» and no answer apart, without the optional", () => {
  const missing = deskMissing(
    deskPosts([
      post("Bajo", null),
      post("Batería", "unavailable"),
      post("Guitarra", "pending"),
      post("Teclado", "unsure"),
      post("Voz", "confirmed"),
      post("Coro", null, { priority: "optional" }),
    ]),
  );
  expect(missing.vacant).toMatchObject({ count: 1, roles: ["Bajo"] });
  expect(missing.cannot).toMatchObject({ count: 1, roles: ["Batería"] });
  expect(missing.waiting).toMatchObject({
    count: 2,
    people: ["Guitarra", "Teclado"],
  });
});

it("only asks for the posts when the reader plans", async () => {
  m.agenda.mockResolvedValue(agenda());
  expect((await read()).body.posts).toBeNull();
  expect(m.rpc).not.toHaveBeenCalled();
  expect(m.tasks).not.toHaveBeenCalled();
  m.agenda.mockResolvedValue(agenda({ canEdit: true }));
  m.rpc.mockResolvedValue({ data: [post("Bajo", null)], error: null });
  expect((await read()).body.posts).toMatchObject({ confirmed: 0, total: 1 });
});

it("whoever plans gets who holds each post and the overdue tasks", async () => {
  m.agenda.mockResolvedValue(agenda({ canEdit: true }));
  m.rpc.mockImplementation(async (name: string) =>
    name === "coverage_matrix"
      ? { data: [post("Guitarra", "pending")], error: null }
      : { data: { assignments: [holder()] }, error: null },
  );
  m.tasks.mockResolvedValue({
    data: [{ title: "Afinar", teams: { name: "Música" } }],
    error: null,
  });
  const { body } = await read();
  expect(body.posts.teams[0].posts[0].person).toBe("Ana Ficticia");
  expect(body.overdue).toEqual([{ title: "Afinar", team: "Música" }]);
  // Without names or tasks the panel still opens, and does not hide it.
  m.rpc.mockImplementation(async (name: string) =>
    name === "coverage_matrix"
      ? { data: [post("Guitarra", "pending")], error: null }
      : { data: null, error: { message: "Forbidden" } },
  );
  m.tasks.mockResolvedValue({ data: null, error: { message: "x" } });
  const blind = (await read()).body;
  expect(blind.posts.teams[0].posts[0].person).toBeNull();
  expect(blind.overdue).toBeNull();
});

it("a failed read of the posts is said, never shown as a meeting without posts", async () => {
  m.agenda.mockResolvedValue(agenda({ canEdit: true }));
  m.rpc.mockResolvedValue({ data: null, error: { message: "x" } });
  expect((await read()).body.posts).toBe("failed");
});

it("a hidden meeting, a bad id and a lost session give nothing", async () => {
  m.agenda.mockRejectedValue(new MeetingHiddenError());
  m.draft.mockResolvedValue(null);
  expect((await read()).status).toBe(404);
  expect((await read("otra")).status).toBe(404);
  m.access.mockResolvedValue({ state: "anonymous" });
  expect((await read()).status).toBe(401);
  expect((await strips(new Request("http://x/?ids="))).status).toBe(401);
});

it("the strips refuse what is not a page of meetings", async () => {
  const ask = (ids: string) => strips(new Request(`http://x/?ids=${ids}`));
  expect((await ask("otra")).status).toBe(400);
  expect((await ask(Array(26).fill(ID).join(","))).status).toBe(400);
});

const detail = (over: Partial<DeskMeeting> = {}) =>
  renderToStaticMarkup(
    createElement(DeskDetail, {
      id: ID,
      meeting: {
        title: "Domingo",
        date: "2027-01-03",
        end: "10:20",
        draft: false,
        changes: false,
        canEdit: false,
        whole: false,
        blocks: deskBlocks([
          block({ id: "a", relevance: "mine" } as Partial<AgendaBlock>),
          block({ id: "b", name: "Mensaje" } as Partial<AgendaBlock>),
        ]),
        posts: null,
        overdue: [],
        ...over,
      },
    }),
  );

it("marks where the reader takes part, also for a screen reader", () => {
  const html = detail();
  expect(html.match(/class="desk-own"/g)).toHaveLength(1);
  expect(html).toContain("<span>Vos</span>");
  expect(html.match(/participás vos/g)).toHaveLength(1);
  expect(detail({ whole: true })).toContain("Vos, toda la reunión");
});

it("whoever serves gets the programme and their part, not the posts nor the editor", () => {
  const html = detail();
  expect(html).toContain("Tu parte");
  for (const planning of ["Qué falta", "Equipos", "Abrir editor"])
    expect(html).not.toContain(planning);
});

it("whoever plans gets the teams and one way to solve each thing", () => {
  const html = detail({
    canEdit: true,
    changes: true,
    posts: deskPosts([post("Bajo", null), post("Voz", "confirmed")]),
  });
  expect(html).toContain("1 de 2 puestos confirmados");
  expect(html).toContain("1 puesto sin nadie");
  expect(html).toContain(`href="/cronograma/${ID}/personas"`);
  expect(html).toContain("Cambios sin publicar");
  expect(html).not.toContain("Está todo listo");
  expect(
    detail({ canEdit: true, posts: deskPosts([post("Voz", "confirmed")]) }),
  ).toContain("Está todo listo");
  // Without posts nobody knows who comes: that is not «todo listo».
  const none = detail({ canEdit: true, posts: deskPosts([]) });
  expect(none).toContain("Sin puestos");
  expect(none).not.toContain("Está todo listo");
});

it("a phone never draws the panel", () => {
  const css = readFileSync("src/app/styles/24-meeting-desk.css", "utf8");
  expect(css).toMatch(
    /^\.desk-panel, \.desk-week, \.desk-date, \.desk-strip \{ display: none; \}/m,
  );
  const wide = css.indexOf("@media (min-width: 1024px)");
  expect(
    css.indexOf(".desk-panel:not([hidden]) { display: block"),
  ).toBeGreaterThan(wide);
});

const holder = (over = {}) => ({
  personName: "Ana Ficticia",
  teamName: "Música",
  roleName: "Guitarra",
  activity: "Puesto de la reunión",
  status: "pending",
  ...over,
});
const people = (posts: ReturnType<typeof deskPosts>) =>
  posts.teams[0].posts.map((p) => p.person);

it("a post says who holds it, and never guesses", () => {
  const rows = [post("Guitarra", "pending"), post("Bajo", null)];
  expect(people(deskPosts(rows, [holder()]))).toEqual(["Ana Ficticia", null]);
  // Another state, an activity instead of a post, or a name kept from the reader.
  for (const other of [
    { status: "confirmed" },
    { activity: "Alabanza" },
    { personName: "Persona asignada" },
  ])
    expect(people(deskPosts(rows, [holder(other)]))).toEqual([null, null]);
  // More answers than posts: nobody can tell whose it is.
  expect(
    people(deskPosts(rows, [holder(), holder({ personName: "Luz Ficticia" })])),
  ).toEqual([null, null]);
});

it("what is missing names the person and the overdue tasks", () => {
  const html = detail({
    canEdit: true,
    posts: deskPosts([post("Guitarra", "pending")], [holder()]),
    overdue: [{ title: "Afinar guitarras", team: "Música" }],
  });
  expect(html).toContain("Ana Ficticia (Guitarra)");
  expect(html).toContain("1 tarea vencida");
  expect(html).toContain("Afinar guitarras (Música)");
  const covered = deskPosts([post("Voz", "confirmed")]);
  // A failed read of the tasks is not «todo listo».
  const failed = detail({ canEdit: true, posts: covered, overdue: null });
  expect(failed).toContain("No se pudo saber si hay vencidas");
  expect(failed).not.toContain("Está todo listo");
  expect(detail({ canEdit: true, posts: covered, overdue: [] })).toContain(
    "Está todo listo",
  );
});
