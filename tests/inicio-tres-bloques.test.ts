import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

// Stage F: Inicio in three blocks (Ahora, Para hacer, Tus fechas).
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  roles: vi.fn(),
  bandeja: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/lib/nav-context", () => ({ loadNavContext: m.roles }));
vi.mock("@/lib/bandeja-load", () => ({ loadBandeja: m.bandeja }));
vi.mock("@/app/auth/actions", () => ({ signOut: vi.fn() }));
vi.mock("@/components/practice/practice-invite", () => ({
  PracticeInvite: () => "[[practice-invite]]",
}));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import Dashboard from "../src/app/(interno)/inicio/page";

const M1 = "66666666-6666-4666-8666-666666666666";
const M2 = "77777777-7777-4777-8777-777777777777";
const T1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const upcoming = [
  {
    id: M1,
    title: "Reunión dominical",
    date: "2099-11-01",
    status: "published",
  },
  {
    id: M2,
    title: "Reunión siguiente",
    date: "2099-11-08",
    status: "published",
  },
];
const ROW = (n: number, date: string) => ({
  assignment_id: `99999999-9999-4999-8999-99999999990${n}`,
  meeting_id: `99999999-9999-4999-8999-99999999991${n}`,
  title: `Culto ${n}`,
  starts_at: `${date}T13:30:00Z`,
  ends_at: `${date}T14:30:00Z`,
  team: "Sonido",
  role: null,
  activity: null,
  status: "pending",
});
const TASK = (n: number) => ({
  taskId: `33333333-3333-4333-8333-33333333333${n}`,
  title: `Tarea ${n}`,
  required: true,
  dueDate: null,
  overdue: false,
  meetingId: M1,
  meetingTitle: "Reunión dominical",
  meetingDate: "2099-11-01",
  teamId: T1,
  teamName: "Sonido",
});
const member = {
  admin: false,
  special: null,
  areas: [{ teamId: T1, level: "collaborator" }],
};
const extra: Record<string, unknown> = {};
const noPermissions = () => {
  extra.can_edit_meetings = false;
  extra.has_permission = false;
};

beforeEach(() => {
  vi.resetAllMocks();
  for (const key of Object.keys(extra)) delete extra[key];
  m.roles.mockResolvedValue(member);
  m.bandeja.mockResolvedValue({ failed: [] });
  m.rpc.mockImplementation(async (name: string) => {
    if (name in extra) return { data: extra[name], error: null };
    if (name === "my_assignment_calendar") return { data: [], error: null };
    if (name === "my_welcome") return { data: null, error: null };
    if (name === "onboarding_counts") return { data: null, error: null };
    if (name === "my_open_tasks") return { data: [], error: null };
    if (name === "list_my_asks") return { data: [], error: null };
    return { data: true, error: null };
  });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "user" },
    client: {
      rpc: (name: string, args: unknown) => m.rpc(name, args),
      from: (table: string) => {
        if (table === "profiles")
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: () =>
                  Promise.resolve({
                    data: { display_name: "Ana Pérez", person_id: "p" },
                    error: null,
                  }),
              }),
            }),
          };
        const chain = {
          maybeSingle: () => Promise.resolve({ data: null, error: null }),
          select: () => chain,
          eq: () => chain,
          gte: () => chain,
          is: () => chain,
          in: () => chain,
          order: () => chain,
          limit: () => Promise.resolve({ data: upcoming, error: null }),
        };
        return chain;
      },
    },
  });
});
const render = async (query = {}) =>
  renderToStaticMarkup(
    await Dashboard({ searchParams: Promise.resolve(query) }),
  );
const plain = (html: string) =>
  html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const pending = (n: number) => ({
  failed: [],
  proposals: Array.from({ length: n }, (_, i) => ({ id: `p${i}` })),
});

describe("Inicio en tres bloques", () => {
  beforeEach(() => {
    noPermissions();
    extra.my_assignment_calendar = [ROW(1, "2099-11-01"), ROW(2, "2099-11-08")];
    m.bandeja.mockResolvedValue(pending(3));
  });

  it("show «Ahora», «Para hacer» and «Tus fechas», in that order, and nothing else", async () => {
    const html = await render();
    const at = (t: string) => html.indexOf(`>${t}`);
    expect(at("Ahora")).toBeGreaterThan(-1);
    expect(at("Ahora")).toBeLessThan(at("Para hacer"));
    expect(at("Para hacer")).toBeLessThan(at("Tus fechas"));
    for (const gone of [
      "Equipos",
      "Próximas",
      "Tus próximas fechas",
      "Tus tareas",
    ])
      expect(plain(html)).not.toContain(gone);
    expect(html).not.toContain('href="/mi-area"');
  });

  it("«Para hacer» opens with the Bandeja's number and links to it", async () => {
    // «Ahora» already asks for Culto 1, one of the three: the row counts the rest.
    const html = await render();
    expect(plain(html)).toContain("2 cosas más esperan tu respuesta");
    expect(html).toMatch(
      /href="\/bandeja"[^>]*>[\s\S]*2 cosas más esperan tu respuesta/,
    );
    m.bandeja.mockResolvedValue(pending(2));
    expect(plain(await render())).toContain("1 cosa más espera tu respuesta");
    m.bandeja.mockResolvedValue(pending(1));
    expect(plain(await render())).not.toContain("espera tu respuesta");
  });

  it("the number is the length of the Bandeja's list, not another count", async () => {
    m.bandeja.mockResolvedValue({
      failed: [],
      proposals: [{ id: "a" }, { id: "b" }],
      offers: [{ id: "c" }],
      gaps: [{ meetingId: M1, teamId: T1, date: "2099-11-01" }],
    });
    expect(plain(await render())).toContain("3 cosas más esperan tu respuesta");
  });

  it("with nothing waiting there is no number row; with a failed read there is no number and no «al día»", async () => {
    m.bandeja.mockResolvedValue({ failed: [] });
    const none = plain(await render());
    expect(none).not.toContain("esperan tu respuesta");
    expect(none).not.toContain("No pudimos leer lo que espera tu respuesta");
    for (const failing of [
      () => Promise.resolve({ failed: ["pedidos"] }),
      () => Promise.reject(new Error("boom")),
    ]) {
      m.bandeja.mockImplementation(failing);
      const text = plain(await render());
      expect(text).toContain("No pudimos leer lo que espera tu respuesta");
      expect(text).not.toMatch(/\b0 cosas|esperan tu respuesta|Estás al día/);
    }
  });

  it("«Tus fechas» lists the next dates and ends with «Días que puedo servir»", async () => {
    extra.my_assignment_calendar = [1, 2, 3, 4, 5, 6, 7].map((n) =>
      ROW(n, `2099-11-0${n}`),
    );
    const html = await render();
    const dates = html.slice(html.indexOf(">Tus fechas"));
    expect(dates.match(/Culto \d/g)?.length).toBe(5);
    expect(dates).toContain("Días que puedo servir");
    expect(dates).toContain('href="/mi-servicio?tab=disponibilidad"');
  });

  it("who has no posts sees the next meetings there, and no «Días» row without a team", async () => {
    extra.my_assignment_calendar = [];
    m.roles.mockResolvedValue({ admin: false, special: "consulta", areas: [] });
    const html = await render();
    const next = html.slice(html.indexOf(">Próximas"));
    expect(next).toContain("Reunión siguiente");
    expect(next).not.toContain("Días que puedo servir");
    m.roles.mockResolvedValue(member);
    expect(plain(await render())).toContain("Días que puedo servir");
  });

  it("at most five rows; the rest are one tap away, and tasks say their meeting and day", async () => {
    extra.my_assignment_calendar = [];
    extra.my_open_tasks = [1, 2, 3, 4, 5, 6].map(TASK);
    const html = await render();
    const todo = html.slice(
      html.indexOf(">Para hacer"),
      html.indexOf("fechas-title"),
    );
    expect(todo.match(/class="tap-row"/g)?.length ?? 0).toBeLessThanOrEqual(5);
    expect(todo).toContain("Tarea 1");
    expect(todo).toContain("Reunión dominical");
    expect(todo).not.toContain("Tarea 5");
    expect(plain(todo)).toContain("Ver los 7 pendientes");
    expect(todo).toContain('href="/inicio?pendientes=1"');
    const all = plain(await render({ pendientes: "1" }));
    expect(all).toContain("Tarea 6");
    expect(all).toContain("3 cosas esperan tu respuesta");
  });

  it("date questions come one at a time, inside «Para hacer», and the rest are counted once", async () => {
    extra.list_my_asks = [
      {
        meeting_id: M1,
        date: "2099-11-01",
        new_items: null,
        answer: "pending",
      },
      {
        meeting_id: M2,
        date: "2099-11-08",
        new_items: null,
        answer: "pending",
      },
    ];
    const html = await render();
    expect(html.match(/¿Podés el/g)).toHaveLength(1);
    // The question sits under «Para hacer» and the row counts only the other one.
    const todo = html.slice(html.indexOf(">Para hacer"));
    expect(todo.indexOf("¿Podés el")).toBeGreaterThan(-1);
    expect(plain(html)).not.toContain("Ver las 2 consultas");
    expect(plain(html)).toContain("1 cosa más espera tu respuesta");
    expect(plain(html)).not.toMatch(/\b2 cosas esperan/);
  });

  it("answering links go to the Bandeja, never to the old screens", async () => {
    const html = await render();
    expect(html).toContain("/bandeja?tab=responder&amp;meeting=");
    expect(html).not.toMatch(/\/(respuestas|avisos|pedidos|notas)[?"/]/);
  });
});

describe("who is just starting", () => {
  it("keeps «Primeros pasos» for an administrator with a church still empty", async () => {
    m.roles.mockResolvedValue({ admin: true, special: null, areas: [] });
    extra.onboarding_counts = {
      teams: 0,
      people: 0,
      roles: 0,
      meetings: 0,
      members: 1,
    };
    const html = await render();
    expect(plain(html)).toContain("Primeros pasos");
    expect(plain(html)).not.toContain("Equipos ·");
  });
});
