import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

// Etapa 4.2 · encabezado de Crono: «+» redondo, «Ajustes de reuniones»,
// contadores tocables, «Mis reuniones · Todas · Ensayos» y caras en la tarjeta.
// Sin pantalla real: el HTML se mide a mano, con una base falsa.
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({
  access: vi.fn(),
  leaderTeams: vi.fn(async () => [] as { id: string; name: string }[]),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/lib/rehearsal-meeting", () => ({
  loadMyResponsibleTeams: m.leaderTeams,
}));
vi.mock("@/app/(interno)/cronograma/actions", () => ({
  cancelMeeting: vi.fn(),
  readMeetingState: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
import Schedule from "../src/app/(interno)/cronograma/page";
import {
  faceSummary,
  scopeFrom,
  withScope,
} from "../src/lib/cronograma-header";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const C = "33333333-3333-4333-8333-333333333333";
const P1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const P2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const P3 = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

type Row = {
  id: string;
  title: string;
  date: string;
  start_local_time?: string;
  status: string;
  version: number;
  draft_revision_id: string | null;
  published_revision_id: string | null;
};
const row = (over: Partial<Row> = {}): Row => ({
  id: A,
  title: "Reunión general",
  date: "2026-11-29",
  status: "published",
  version: 1,
  draft_revision_id: "d",
  published_revision_id: "p",
  ...over,
});

type World = {
  canEdit: boolean;
  rows: Row[];
  mine?: string[] | "error";
  ensayos?: string[];
  total?: number;
  mineTotal?: number;
  confirmations?: Record<
    string,
    { personId: string; name: string; status: string }[] | "error"
  >;
  /** The posts of every meeting; by default `POSTS`. */
  posts?: Post[] | "error";
  /** The general drafts a team Responsable may read (`led_drafts`). */
  led?: unknown;
};
type Call = {
  table: string;
  head: boolean;
  ops: [string, unknown[]][];
};

function confirmationPayload(
  id: string,
  people: { personId: string; name: string; status: string }[],
) {
  return {
    meetingId: id,
    title: "x",
    date: "2026-11-29",
    assignments: people.map((p, index) => ({
      id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
      status: p.status,
      respondedAt: null,
      personId: p.personId,
      personName: p.name,
      teamName: "Música",
      roleName: "Voz",
      activity: "Puesto de la reunión",
      history: [],
    })),
  };
}

type Post = {
  priority: "critical" | "required" | "optional";
  status: "pending" | "confirmed" | "unavailable" | "unsure" | null;
  teamName?: string;
};
// Four required posts (one with nobody) and an optional one, which never counts.
const POSTS: Post[] = [
  { priority: "critical", status: "confirmed" },
  { priority: "required", status: "pending" },
  { priority: "required", status: "unavailable" },
  { priority: "required", status: null },
  { priority: "optional", status: "confirmed" },
];

function setup(world: World) {
  const calls: Call[] = [];
  const rpcCalls: string[] = [];
  const idsIn = (call: Call) =>
    call.ops.find(
      ([name, args]) => name === "in" && args[0] === "id",
    )?.[1][1] as string[] | undefined;
  const from = (table: string) => {
    const call: Call = { table, head: false, ops: [] };
    const builder: Record<string, unknown> = {};
    for (const method of [
      "select",
      "eq",
      "or",
      "gte",
      "in",
      "ilike",
      "order",
      "not",
      "is",
      "limit",
    ])
      builder[method] = (...args: unknown[]) => {
        call.ops.push([method, args]);
        if (method === "select" && (args[1] as { head?: boolean })?.head)
          call.head = true;
        return builder;
      };
    builder.range = () => {
      calls.push(call);
      const ids = idsIn(call);
      return Promise.resolve({
        data: ids ? world.rows.filter((r) => ids.includes(r.id)) : world.rows,
        error: null,
      });
    };
    builder.then = (
      resolve: (value: unknown) => unknown,
      reject: (reason: unknown) => unknown,
    ) => {
      calls.push(call);
      const result = call.head
        ? { count: idsIn(call) ? world.mineTotal : world.total, error: null }
        : table === "meetings"
          ? { data: (world.ensayos ?? []).map((id) => ({ id })), error: null }
          : { data: [], error: null };
      return Promise.resolve(result).then(resolve, reject);
    };
    return builder;
  };
  const rpc = (name: string, args?: { p_meeting?: string }) => {
    rpcCalls.push(name);
    if (name === "can_edit_meetings")
      return Promise.resolve({ data: world.canEdit, error: null });
    if (name === "team_note_editor_teams")
      return Promise.resolve({
        data: world.led ? [{ id: P1, name: "Sonido" }] : [],
        error: null,
      });
    if (name === "led_drafts")
      return Promise.resolve(
        world.led === "error"
          ? { data: null, error: { message: "boom" } }
          : { data: world.led ?? [], error: null },
      );
    if (name === "my_assignment_calendar")
      return Promise.resolve(
        world.mine === "error"
          ? { data: null, error: { message: "boom" } }
          : {
              data: (world.mine ?? []).map((meeting_id) => ({ meeting_id })),
              error: null,
            },
      );
    if (name === "coverage_matrix") {
      const posts = world.posts ?? POSTS;
      return Promise.resolve(
        posts === "error"
          ? { data: null, error: { message: "boom" } }
          : {
              data: world.rows.flatMap(({ id }) =>
                posts.map((post) => ({
                  meetingId: id,
                  teamId: P1,
                  roleId: P2,
                  roleName: "Voz",
                  teamName: "Música",
                  ...post,
                })),
              ),
              error: null,
            },
      );
    }
    if (name === "get_meeting_confirmations") {
      const found = world.confirmations?.[args?.p_meeting ?? ""];
      if (!found || found === "error")
        return Promise.resolve({ data: null, error: { message: "Forbidden" } });
      return Promise.resolve({
        data: confirmationPayload(args!.p_meeting!, found),
        error: null,
      });
    }
    return Promise.resolve({ data: null, error: null });
  };
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc, from },
  });
  return { calls, rpcCalls };
}
async function render(params: Record<string, string> = {}) {
  return renderToStaticMarkup(
    await Schedule({ searchParams: Promise.resolve(params) }),
  );
}
const heading = (html: string) =>
  html.match(/<div class="page-heading">[\s\S]*?<\/div><\/div>/)?.[0] ?? "";
// The opening tag of the link to `href`, whatever order its attributes come in.
const anchor = (html: string, href: string) =>
  html.match(new RegExp(`<a [^>]*href="${href}"[^>]*>`))?.[0] ?? "";
const pills = (html: string) =>
  html.match(/<nav class="filter-pills"[\s\S]*?<\/nav>/)?.[0] ?? "";

beforeEach(() => {
  vi.resetAllMocks();
});

describe("encabezado de quien coordina", () => {
  it("«+ Crear» a Nueva reunión; «Ajustes de reuniones» y Contenidos van en el «⋯»", async () => {
    setup({ canEdit: true, rows: [row()] });
    const html = await render();
    const bar = heading(html);
    const create = anchor(bar, "/cronograma/nueva");
    expect(create).toContain("button-primary");
    expect(bar).toContain('<span class="action-word">Crear</span></a>');
    expect(html).not.toContain("+ Nueva reunión");
    expect(html).not.toContain("Tipos y plantillas");
    const menu =
      bar.match(
        /<details class="overflow-menu more-menu"[\s\S]*?<\/details>/,
      )?.[0] ?? "";
    expect(menu).toContain('href="/cronograma/catalogos"');
    expect(menu).toContain("Ajustes de reuniones");
    // 7.1: «Contenidos reutilizables» es una pestaña de «Recursos».
    expect(menu).toContain('href="/recursos?tab=contenidos"');
    expect(menu).toContain("Contenidos");
  });

  it("quien no coordina no ve «+», «Ajustes» ni Contenidos (la base sigue decidiendo)", async () => {
    setup({ canEdit: false, rows: [row()] });
    const html = await render();
    expect(html).not.toContain("/cronograma/nueva");
    expect(html).not.toContain("/cronograma/catalogos");
    expect(html).not.toContain("Ajustes de reuniones");
    expect(html).not.toContain("Nueva reunión");
    expect(html).not.toContain('"/recursos?tab=contenidos"');
    // Contadores y filtros sí: usan lo que la persona ya puede leer.
    expect(pills(html)).toContain("Mías");
  });

  it("el nombre visible de la pantalla de catálogos pasa a «Ajustes de reuniones» sin mover la ruta", () => {
    const source = readFileSync(
      "src/app/(interno)/cronograma/catalogos/page.tsx",
      "utf8",
    );
    expect(source).toContain(
      'export const metadata = { title: "Ajustes de reuniones" }',
    );
  });
});

describe("la cuenta va dentro de las píldoras", () => {
  it("«Mías» y «Próximas» llevan su número y siguen filtrando", async () => {
    setup({
      canEdit: true,
      rows: [row()],
      mine: [A, B],
      total: 5,
      mineTotal: 2,
    });
    const html = await render();
    const bar = pills(html);
    expect(bar).toMatch(
      /<a[^>]*href="\/cronograma\?view=upcoming&amp;scope=mine"[^>]*>Mías<span class="folder-pill-count">2<\/span>/,
    );
    expect(bar).toMatch(
      /<a[^>]*href="\/cronograma\?view=upcoming"[^>]*>Próximas<span class="folder-pill-count">5<\/span>/,
    );
    expect(html).not.toContain("crono-counters");
  });

  it("sin número cuando la lectura no responde (nunca un 0 inventado)", async () => {
    setup({ canEdit: true, rows: [row()], mine: [A] });
    const bar = pills(await render());
    expect(bar).not.toContain("folder-pill-count");
  });

  it("el historial no ofrece «Mías» ni números (no hay lectura de asignaciones pasadas)", async () => {
    setup({ canEdit: true, rows: [row({ status: "finished" })], total: 4 });
    const html = await render({ view: "history" });
    expect(pills(html)).not.toContain("Mías");
    expect(pills(html)).toContain("Historial");
    expect(pills(html)).not.toContain("Ensayos");
    expect(pills(html)).not.toContain("folder-pill-count");
  });
});

describe("selector Próximas · Mías · Historial", () => {
  it("en ese orden, «Próximas» marcada por defecto y la lista sin filtro de ids", async () => {
    const { calls } = setup({ canEdit: true, rows: [row()], mine: [A] });
    const html = await render();
    const bar = pills(html);
    expect(bar.indexOf("Próximas")).toBeLessThan(bar.indexOf("Mías"));
    expect(bar.indexOf("Mías")).toBeLessThan(bar.indexOf("Historial"));
    expect(bar).not.toContain("Ensayos");
    expect(bar).toMatch(
      /aria-current="page"[^>]*href="\/cronograma\?view=upcoming"[^>]*>Próximas|href="\/cronograma\?view=upcoming"[^>]*aria-current="page"[^>]*>Próximas/,
    );
    const list = calls.find((c) => c.table === "meeting_list" && !c.head)!;
    expect(list.ops.some(([n, a]) => n === "in" && a[0] === "id")).toBe(false);
  });

  it("«Mías» suma mis asignaciones y los ensayos de mis equipos (sin programas paralelos)", async () => {
    const { calls } = setup({
      canEdit: false,
      rows: [
        row(),
        row({ id: B, title: "Otra" }),
        row({ id: C, title: "Ensayo" }),
      ],
      mine: [B],
      ensayos: [C],
    });
    const html = await render({ scope: "mine" });
    expect(html).toContain("Otra");
    expect(html).toContain("Ensayo");
    expect(html).not.toContain("Reunión general");
    const list = calls.find((c) => c.table === "meeting_list" && !c.head)!;
    expect(list.ops).toContainEqual(["in", ["id", [B, C]]]);
    const ensayos = calls.find((c) => c.table === "meetings")!;
    expect(ensayos.ops).toContainEqual(["is", ["parent_meeting_id", null]]);
    expect(ensayos.ops).toContainEqual(["not", ["owner_team_id", "is", null]]);
  });

  it("un Responsable que no planifica ve «Reunión de equipo»; quien no responde ningún equipo, nada", async () => {
    setup({ canEdit: false, rows: [row()] });
    m.leaderTeams.mockResolvedValueOnce([{ id: "t", name: "Multimedia" }]);
    const withTeam = await render();
    expect(withTeam).toContain('href="/cronograma/nueva"');
    expect(withTeam).toContain("Reunión de equipo");
    setup({ canEdit: false, rows: [row()] });
    expect(await render()).not.toContain('href="/cronograma/nueva"');
    setup({ canEdit: false, rows: [row()] });
    m.leaderTeams.mockRejectedValueOnce(new Error("boom"));
    expect(await render()).not.toContain('href="/cronograma/nueva"');
  });

  it("un ensayo que ya estaba entre mis asignaciones no se cuenta dos veces", async () => {
    const { calls } = setup({
      canEdit: false,
      rows: [row({ id: B, title: "Otra" })],
      mine: [B],
      ensayos: [B],
    });
    await render({ scope: "mine" });
    const list = calls.find((c) => c.table === "meeting_list" && !c.head)!;
    expect(list.ops).toContainEqual(["in", ["id", [B]]]);
  });

  it("«Mías» filtra por las reuniones de my_assignment_calendar", async () => {
    const { calls } = setup({
      canEdit: false,
      rows: [row(), row({ id: B, title: "Otra" })],
      mine: [B],
    });
    const html = await render({ scope: "mine" });
    expect(html).toContain("Otra");
    expect(html).not.toContain("Reunión general");
    const list = calls.find((c) => c.table === "meeting_list" && !c.head)!;
    expect(list.ops).toContainEqual(["in", ["id", [B]]]);
    expect(pills(html)).toMatch(/aria-current="page"[^>]*>Mías/);
  });

  it("sin reuniones propias: estado vacío y no se consulta la lista", async () => {
    const { calls } = setup({ canEdit: false, rows: [row()], mine: [] });
    const html = await render({ scope: "mine" });
    expect(html).not.toContain("Reunión general");
    expect(html).toContain("No tenés reuniones asignadas");
    expect(calls.some((c) => c.table === "meeting_list" && !c.head)).toBe(
      false,
    );
  });

  it("si no se pueden leer las asignaciones propias, falla en voz alta en vez de decir «ninguna»", async () => {
    setup({ canEdit: false, rows: [row()], mine: "error" });
    await expect(render({ scope: "mine" })).rejects.toThrow();
  });

  it("el período, la paginación y la búsqueda conservan la píldora elegida", async () => {
    setup({ canEdit: true, rows: [row()], mine: [A] });
    const mine = await render({ scope: "mine" });
    expect(mine).toContain('<input type="hidden" name="scope" value="mine"/>');
    // El historial no tiene «Mías»: ese enlace vuelve a «Próximas».
    expect(mine).toContain('href="/cronograma?view=history"');
  });
});

describe("caras en la tarjeta", () => {
  const people = [
    { personId: P1, name: "Ana Pérez", status: "confirmed" },
    { personId: P2, name: "Beto Ruiz", status: "pending" },
    { personId: P3, name: "Cora Gil", status: "unavailable" },
  ];
  it("quien coordina ve avatares con su respuesta dicha en texto y el chip n/m", async () => {
    const { rpcCalls } = setup({
      canEdit: true,
      rows: [row()],
      confirmations: { [A]: people },
    });
    const html = await render();
    expect(rpcCalls).toContain("get_meeting_confirmations");
    // One count line, a bar and the teams that wait as chips; the people open
    // only when a team is touched.
    expect(html).toContain("<strong>1 de 4</strong>");
    expect(html).toContain('role="progressbar"');
    expect(html.replace(/<!-- -->|<[^>]+>/g, "")).toContain(
      "1/4 puestos confirmados",
    );
    expect(html).not.toContain("Ana Pérez");
    // The state is told in text, so there is no legend of dot colors.
    expect(html).not.toContain("Qué significa cada punto");
  });

  it("quien no coordina no ve caras y no se lee el detalle de nadie", async () => {
    const { rpcCalls } = setup({
      canEdit: false,
      rows: [row()],
      confirmations: { [A]: people },
    });
    const html = await render();
    expect(rpcCalls).not.toContain("get_meeting_confirmations");
    expect(html).not.toContain("Ana Pérez");
    expect(html).not.toContain('role="progressbar"');
  });

  it("una lectura que falla deja la tarjeta sin caras (no «0/0») y el resto intacto", async () => {
    setup({
      canEdit: true,
      rows: [row(), row({ id: B, title: "Segunda" })],
      confirmations: { [A]: "error", [B]: people },
    });
    const html = await render();
    expect(html).toContain("Reunión general");
    expect(html).toContain("Segunda");
    expect(html).not.toContain("0/0");
    expect(html.match(/class="team-summary"/g)).toHaveLength(1);
  });

  it("sin la lectura de puestos, o sin puestos requeridos, no inventa una cuenta", async () => {
    for (const posts of ["error" as const, []]) {
      setup({
        canEdit: true,
        rows: [row()],
        confirmations: { [A]: people },
        posts,
      });
      const html = await render();
      expect(html).toContain("Reunión general");
      expect(html).not.toContain('class="team-summary"');
      // «Sin puestos» is only said when it was read, never for a failure.
      expect(html.includes("Sin puestos")).toBe(posts !== "error");
    }
  });

  it("con puestos y nadie asignado cuenta igual, aunque la base no dé personas", async () => {
    setup({
      canEdit: true,
      rows: [row()],
      confirmations: { [A]: "error" },
      posts: [{ status: null, priority: "required" }],
    });
    expect(await render()).toContain("<strong>0 de 1</strong>");
  });

  it("no hay caras en el historial ni en reuniones canceladas", async () => {
    const { rpcCalls } = setup({
      canEdit: true,
      rows: [row({ status: "cancelled" })],
      confirmations: { [A]: people },
    });
    const html = await render({ view: "history" });
    expect(rpcCalls).not.toContain("get_meeting_confirmations");
    expect(html).not.toContain("Ana Pérez");
  });
});

describe("piezas puras", () => {
  it("scopeFrom: por defecto «all»; «mine» solo en próximas", () => {
    expect(scopeFrom({}, "upcoming")).toBe("all");
    expect(scopeFrom({ scope: "mine" }, "upcoming")).toBe("mine");
    expect(scopeFrom({ scope: "mine" }, "history")).toBe("all");
    expect(scopeFrom({ scope: "ensayos" }, "upcoming")).toBe("all");
    expect(scopeFrom({ scope: "x" }, "upcoming")).toBe("all");
    expect(scopeFrom({ scope: ["mine"] }, "upcoming")).toBe("all");
  });
  it("withScope: agrega el parámetro solo si no es «all»", () => {
    expect(withScope("/cronograma?view=upcoming", "all")).toBe(
      "/cronograma?view=upcoming",
    );
    expect(withScope("/cronograma?view=upcoming", "mine")).toBe(
      "/cronograma?view=upcoming&scope=mine",
    );
  });
  it("faceSummary cuenta puestos requeridos, como Personas, y no personas", () => {
    const rows = [
      { personId: P1, personName: "Ana", status: "confirmed" as const },
      { personId: P1, personName: "Ana", status: "pending" as const },
      { personId: P2, personName: "Beto", status: "confirmed" as const },
      { personId: P3, personName: "Cora", status: "unavailable" as const },
    ].map((r) => ({ ...r, teamName: "Música" }));
    expect(faceSummary(rows, [])).toBeNull();
    const posts = POSTS.map((post) => ({ teamName: "Música", ...post }));
    const summary = faceSummary(rows, [
      ...posts,
      { teamName: "Sonido", priority: "required", status: "confirmed" },
    ])!;
    expect(summary).toMatchObject({ confirmed: 2, total: 5, unavailable: 1 });
    expect(
      summary.teams.map((t) => [t.name, t.confirmed, t.total, t.vacant]),
    ).toEqual([
      ["Música", 1, 4, 1],
      ["Sonido", 1, 1, 0],
    ]);
    // Each person once, with the answer that still waits, who waits first.
    expect(summary.teams[0].people.map((p) => p.name)).toEqual([
      "Ana",
      "Cora",
      "Beto",
    ]);
  });

  it("lleva la ruta de la foto de cada persona, la que la compartió, a su equipo", () => {
    const rows = [
      {
        personId: P1,
        personName: "Ana",
        status: "confirmed" as const,
        teamName: "Música",
        avatarPath: `${P1}/avatar.jpg`,
      },
      {
        personId: P2,
        personName: "Beto",
        status: "pending" as const,
        teamName: "Música",
        avatarPath: null,
      },
    ];
    const team = faceSummary(rows, [
      { teamName: "Música", priority: "required", status: "pending" },
    ])!.teams[0];
    expect(team.people.find((p) => p.name === "Ana")?.photoPath).toBe(
      `${P1}/avatar.jpg`,
    );
    expect(team.people.find((p) => p.name === "Beto")?.photoPath).toBeNull();
  });

  it("solo deja reemplazar a quien puede asignar en el equipo de esa persona", () => {
    const rows = [
      {
        personId: P1,
        personName: "Ana",
        status: "unavailable" as const,
        teamName: "Música",
        canEditNote: true,
      },
      {
        personId: P2,
        personName: "Beto",
        status: "unavailable" as const,
        teamName: "Música",
        canEditNote: false,
      },
    ];
    const people = faceSummary(rows, [
      { teamName: "Música", priority: "required", status: "pending" },
    ])!.teams[0].people;
    expect(people.find((p) => p.name === "Ana")?.canReplace).toBe(true);
    expect(people.find((p) => p.name === "Beto")?.canReplace).toBe(false);
  });

  it("«Completar equipo» solo llega a los equipos donde puede asignar", () => {
    const posts = [P1, P2].map((teamId, i) => ({
      teamId,
      teamName: ["Música", "Sonido"][i],
      priority: "required" as const,
      status: null,
    }));
    const can = (assignable?: Set<string>) =>
      faceSummary([], posts, assignable)!.teams.map((team) => team.canAssign);
    expect(can(new Set([P2]))).toEqual([false, true]);
    // Un permiso que no se pudo leer no ofrece nada.
    expect(can()).toEqual([false, false]);
  });
});

describe("borradores del Responsable de equipo (30/12/2026)", () => {
  const draft = (over: object = {}) => ({
    id: B,
    title: "Reunión de jóvenes",
    date: "2026-11-28",
    startLocalTime: "19:00",
    ...over,
  });
  const titles = (html: string) =>
    [...html.matchAll(/<h3><a [^>]*>([^<]+)</g)].map((m) => m[1]);

  it("van en orden de fecha, marcados y sin menú, y suman a «Próximas»", async () => {
    setup({
      canEdit: false,
      rows: [row()],
      total: 1,
      led: [draft(), draft({ id: C, title: "Vigilia", date: "2026-12-05" })],
    });
    const html = await render();
    expect(titles(html)).toEqual([
      "Reunión de jóvenes",
      "Reunión general",
      "Vigilia",
    ]);
    const item = html.match(/<li data-state="draft">[\s\S]*?<\/li>/)?.[0] ?? "";
    expect(item).toContain(`href="/cronograma/${B}/ver"`);
    expect(item).toContain(">Borrador<");
    expect(item).toContain("19:00");
    expect(item).not.toContain("overflow-menu");
    expect(pills(html)).toContain(
      'Próximas<span class="folder-pill-count">3</span>',
    );
  });

  it("respetan la búsqueda, el estado, «Mías» e Historial", async () => {
    const world = {
      canEdit: false,
      rows: [] as Row[],
      mine: [] as string[],
      led: [draft()],
    };
    const cases: [Record<string, string>, boolean][] = [
      [{ q: "JÓVENES" }, true],
      [{ q: "vigilia" }, false],
      [{ status: "draft" }, true],
      [{ status: "published" }, false],
      [{ scope: "mine" }, false],
      [{ view: "history" }, false],
    ];
    for (const [params, seen] of cases) {
      setup(world);
      expect(titles(await render(params)), JSON.stringify(params)).toEqual(
        seen ? ["Reunión de jóvenes"] : [],
      );
    }
  });

  it("no se repiten para quien coordina, y una falla no rompe la lista", async () => {
    setup({
      canEdit: true,
      rows: [row({ id: B, status: "draft" })],
      led: [draft()],
    });
    expect(titles(await render())).toEqual(["Reunión general"]);
    setup({ canEdit: false, rows: [row()], led: "error" });
    expect(titles(await render())).toEqual(["Reunión general"]);
  });

  it("el mismo día, la que no tiene hora va última, como en la base", async () => {
    setup({
      canEdit: false,
      rows: [row({ date: "2026-11-28", start_local_time: "20:00:00" })],
      led: [draft({ startLocalTime: null })],
    });
    expect(titles(await render())).toEqual([
      "Reunión general",
      "Reunión de jóvenes",
    ]);
  });

  it("con más de una página, ninguna reunión se pierde ni se repite", async () => {
    const many = Array.from({ length: 30 }, (_, i) =>
      row({
        id: `44444444-4444-4444-8444-${String(i).padStart(12, "0")}`,
        title: `Publicada ${i}`,
        date: `2027-01-${String(i + 1).padStart(2, "0")}`,
      }),
    );
    const world = {
      canEdit: false,
      rows: many,
      led: [
        draft({ date: "2027-01-10" }),
        draft({ id: C, title: "Vigilia", date: "2027-01-28" }),
      ],
    };
    setup(world);
    const first = titles(await render());
    setup(world);
    const second = titles(await render({ page: "2" }));
    expect(first).toHaveLength(25);
    expect(new Set([...first, ...second]).size).toBe(32);
    expect(second).toContain("Vigilia");
  });
});
