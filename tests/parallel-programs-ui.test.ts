import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement as h, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("server-only", () => ({}));
vi.mock("@/app/(interno)/cronograma/[id]/actions", () => ({
  addParallelProgram: vi.fn(),
}));
import {
  ParallelLive,
  ParallelPrograms,
} from "@/components/editor/parallel-programs";
import { loadParallel } from "@/lib/parallel";

const draw = (node: ReactNode) =>
  renderToStaticMarkup(node).replaceAll("<!-- -->", "");
const render = (props: Parameters<typeof ParallelPrograms>[0]) =>
  draw(h(ParallelPrograms, props));
const program = {
  id: "c1",
  title: "Taller infantil",
  startLocalTime: "18:51",
  live: null,
  serving: false,
};

describe("«A la misma hora»", () => {
  it("who only sees others reads «Otra actividad en curso», with nothing to open", () => {
    const html = render({
      parentId: "p",
      data: { programs: [], others: 2 },
      canAdd: false,
    });
    expect(html).toContain("<h2>A la misma hora</h2>");
    expect(html).toContain("Otra actividad en curso");
    expect(html).toContain("No participás");
    expect(html).not.toContain("<form");
    expect(html).not.toContain("<a ");
  });
  it("who coordinates gets a link to the program and the add form", () => {
    const html = render({
      parentId: "p",
      data: { programs: [program], others: 0 },
      canAdd: true,
    });
    expect(html).toContain('href="/cronograma/c1"');
    expect(html).toContain("<small>18:51</small>");
    // The form waits folded behind its own row.
    expect(html).toContain("<summary>+ Agregar programa paralelo</summary>");
  });
  it("who serves there reads it next to the time, or to the state of the live", () => {
    const detail = (over: Partial<typeof program> | { live: "running" }) =>
      render({
        parentId: "p",
        data: {
          programs: [{ ...program, serving: true, ...over }],
          others: 0,
        },
        canAdd: false,
      });
    expect(detail({})).toContain("<small>Servís acá · 18:51</small>");
    expect(detail({ live: "running" })).toContain(
      "<small>Servís acá · En curso</small>",
    );
  });
  it("renders nothing when there is nothing to show or add", () => {
    expect(
      render({
        parentId: "p",
        data: { programs: [], others: 0 },
        canAdd: false,
      }),
    ).toBe("");
  });
});

describe("the way into the live of a parallel program", () => {
  const live = (
    status: "ready" | "running" | "interrupted" | "finished",
    can: { canOperate?: boolean; canLead?: boolean } = {},
  ) =>
    draw(
      h(ParallelLive, {
        id: "c1",
        live: { status, canOperate: false, canLead: false, ...can },
        today: true,
      }),
    );
  const lead = { canOperate: true, canLead: true };
  it("who leads starts it and, once started, opens it", () => {
    expect(live("ready", lead)).toMatch(
      /href="\/en-vivo\/c1"[^>]*>Iniciar en vivo</,
    );
    for (const status of ["running", "interrupted"] as const)
      expect(live(status, lead)).toContain(">Abrir en vivo<");
  });
  it("who cannot operate follows it once it is on, and starts nothing", () => {
    expect(live("running")).toMatch(/href="\/en-vivo\/c1"[^>]*>Ver en vivo</);
    expect(live("ready")).toBe("");
    // Operating is not leading: the database refuses their «start».
    expect(live("ready", { canOperate: true })).toBe("");
  });
  it("a closed one offers nothing", () => {
    expect(live("finished", lead)).toBe("");
  });
});

describe("loadParallel", () => {
  const main = "11111111-1111-4111-8111-111111111111";
  const child = "22222222-2222-4222-8222-222222222222";
  const secret = "33333333-3333-4333-8333-333333333333";
  const forbidden = { data: null, error: { message: "Forbidden" } };
  const ok = (data: unknown) => ({ data, error: null });
  let rpcs: Record<string, unknown>;
  let tables: Record<string, unknown>;
  const rpc = vi.fn(async (name: string) => rpcs[name] ?? forbidden);
  const asked: string[] = [];
  const access = {
    orgId: "org",
    client: {
      rpc,
      from: (table: string) => {
        asked.push(table);
        const query = {
          select: () => query,
          eq: () => query,
          in: async () => tables[table] ?? ok([]),
          maybeSingle: async () => tables[table] ?? ok(null),
        };
        return query;
      },
    },
  } as unknown as Parameters<typeof loadParallel>[0];
  beforeEach(() => {
    rpc.mockClear();
    asked.length = 0;
    rpcs = {};
    tables = {};
  });

  it("says which ones are on and where the person serves", async () => {
    rpcs.parallel_programs = ok({
      programs: [
        {
          id: child,
          title: "Taller infantil",
          startLocalTime: "18:51",
          status: "published",
        },
      ],
      others: 0,
    });
    rpcs.my_assignment_calendar = ok([{ meeting_id: child }]);
    tables.meeting_live_state = ok([{ meeting_id: child, status: "running" }]);
    expect(await loadParallel(access, main)).toEqual({
      kind: "main",
      programs: [
        {
          id: child,
          title: "Taller infantil",
          startLocalTime: "18:51",
          live: "running",
          serving: true,
        },
      ],
      others: 0,
    });
  });
  it("without programs of their own it reads nothing else: only the count", async () => {
    rpcs.parallel_programs = ok({ programs: [], others: 1 });
    expect(await loadParallel(access, main)).toEqual({
      kind: "main",
      programs: [],
      others: 1,
    });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(asked).toEqual([]);
  });
  it("keeps the program when the state or the assignments cannot be read", async () => {
    rpcs.parallel_programs = ok({
      programs: [
        { id: child, title: "Taller", startLocalTime: "18:51", status: "x" },
      ],
      others: 0,
    });
    tables.meeting_live_state = forbidden;
    expect(await loadParallel(access, main)).toMatchObject({
      programs: [{ id: child, live: null, serving: false }],
    });
  });
  it("in the parallel one it brings the main meeting and what the person can do", async () => {
    tables.meetings = ok({ parent_meeting_id: main });
    tables.meeting_list = ok({ title: "Reunión con niños" });
    rpcs.get_live_snapshot = ok({
      status: "ready",
      canOperate: true,
      canLead: true,
    });
    expect(await loadParallel(access, child)).toEqual({
      kind: "child",
      parent: { id: main, title: "Reunión con niños" },
      live: { status: "ready", canOperate: true, canLead: true },
    });
  });
  it("a draft has no live yet, and a meeting out of reach answers nothing", async () => {
    tables.meetings = ok({ parent_meeting_id: main });
    expect(await loadParallel(access, child)).toMatchObject({
      kind: "child",
      parent: { id: main, title: null },
      live: null,
    });
    tables.meetings = ok(null);
    expect(await loadParallel(access, secret)).toBeNull();
  });
});
