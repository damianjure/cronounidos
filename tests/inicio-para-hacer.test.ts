import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

// Inicio for Coordinación and Admin: «Para hacer · N» is the Bandeja's number
// and its rows add up to it (mockup approved 22/12/2026).
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  roles: vi.fn(),
  bandeja: vi.fn(),
  invitations: vi.fn(),
}));
vi.mock("@/lib/my-invitations", () => ({ loadInvitations: m.invitations }));
vi.mock("@/components/inicio/response-card", () => ({
  ResponseCard: ({
    invitationCount,
    requests,
  }: {
    invitationCount: number;
    requests: unknown[];
  }) => `[[respond ${invitationCount}+${requests.length}]]`,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/lib/nav-context", () => ({ loadNavContext: m.roles }));
vi.mock("@/lib/bandeja-load", () => ({ loadBandeja: m.bandeja }));
vi.mock("@/app/auth/actions", () => ({ signOut: vi.fn() }));
vi.mock("@/components/practice/practice-invite", () => ({
  PracticeInvite: () => null,
}));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import Dashboard from "../src/app/(interno)/inicio/page";
import { bandejaList } from "../src/lib/bandeja";

const uid = (n: number) =>
  `40000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const M1 = uid(1);
const ROW = (n: number, date: string, status = "pending") => ({
  assignment_id: uid(100 + n),
  meeting_id: uid(200 + n),
  title: `Culto ${n}`,
  starts_at: `${date}T13:30:00Z`,
  ends_at: `${date}T14:30:00Z`,
  team: "Programa",
  role: "Conducción",
  activity: null,
  status,
});
const turn = (n: number, date: string) => ({
  meetingId: uid(200 + n),
  date,
  own: [{ status: "pending" }],
});
const request = {
  id: uid(300),
  meetingId: M1,
  meetingTitle: "Domingo completo",
  date: "2099-12-20",
  body: "¿Pueden pasarme el video del mensaje antes del sábado para probar el audio?",
  state: "pending",
  answer: null,
  sender: null,
  to: "Programa",
  answeredBy: null,
  canAnswer: true,
};
/** One request, two own dates and two other things: five in the Bandeja. */
const five = () => ({
  failed: [],
  meetings: [turn(1, "2099-12-27"), turn(2, "2100-01-14")],
  requests: [request],
  gaps: [{ meetingId: M1, teamId: uid(9), date: "2099-12-20" }],
  accounts: [{ userId: uid(8) }],
});
const invitations = (count: number) => ({
  proposals: [],
  offers: [],
  rehearsals: [],
  accepted: 0,
  count,
  failed: false,
});
const extra: Record<string, unknown> = {};

beforeEach(() => {
  vi.resetAllMocks();
  for (const key of Object.keys(extra)) delete extra[key];
  extra.my_assignment_calendar = [ROW(1, "2099-12-27"), ROW(2, "2100-01-14")];
  m.roles.mockResolvedValue({ admin: true, special: null, areas: [] });
  m.bandeja.mockResolvedValue(five());
  m.invitations.mockResolvedValue(invitations(0));
  m.rpc.mockImplementation(async (name: string) => {
    if (name in extra) return { data: extra[name], error: null };
    if (name === "my_welcome") return { data: null, error: null };
    if (name === "onboarding_counts") return { data: null, error: null };
    if (name.startsWith("my_") || name.startsWith("list_"))
      return { data: [], error: null };
    return { data: true, error: null };
  });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "user" },
    client: {
      rpc: (name: string, args: unknown) => m.rpc(name, args),
      from: () => {
        const chain = {
          maybeSingle: () => Promise.resolve({ data: null, error: null }),
          select: () => chain,
          eq: () => chain,
          gte: () => chain,
          is: () => chain,
          in: () => chain,
          order: () => chain,
          limit: () => Promise.resolve({ data: [], error: null }),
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
const todo = (html: string) =>
  html.slice(html.indexOf(">Para hacer"), html.indexOf('id="fechas-title"'));
const counts = (html: string) =>
  [...html.matchAll(/class="todo-count">(\d+)</g)].map((x) => Number(x[1]));

describe("«Para hacer» for Coordinación and Admin", () => {
  it("shows the Bandeja's number, and rows that add up to it", async () => {
    const badge = bandejaList(five() as never).length;
    const html = await render();
    expect(badge).toBe(5);
    expect(plain(html)).toContain(`Para hacer · ${badge}`);
    expect(counts(todo(html))).toEqual([1, 2, 2]);
    expect(counts(todo(html)).reduce((a, b) => a + b)).toBe(badge);
    expect(plain(html)).not.toMatch(/esperan? tu respuesta|Te piden/);
  });

  it("names the request, the own dates and leaves the rest to the Bandeja", async () => {
    const text = plain(todo(await render()));
    expect(text).toContain("Pedido para Programa");
    expect(text).toContain("«¿Pueden pasarme el video");
    expect(text).toContain("…» · Dom 20/12");
    expect(text).toContain("Fechas tuyas sin responder");
    expect(text).toContain("Dom 27/12 y Jue 14/01 · Conducción · Programa");
    expect(text).toContain("Otras respuestas pendientes En Bandeja");
    const html = await render();
    expect(html).toContain(`href="/bandeja?tab=responder#pedido-${uid(300)}"`);
    expect(html).toContain('href="/bandeja"');
  });

  it("keeps the inline answers of an invitation, counted only once", async () => {
    m.invitations.mockResolvedValue(invitations(1));
    m.bandeja.mockResolvedValue({
      ...five(),
      offers: [{ id: uid(500) }],
    });
    const html = await render();
    expect(plain(html)).toContain("Para hacer · 6");
    // The card holds the invitation; the request has its own row.
    expect(todo(html)).toContain("[[respond 1+0]]");
    expect(counts(todo(html))).toEqual([1, 2, 2]);
  });

  it("keeps what is not in the Bandeja apart, outside the number", async () => {
    extra.my_open_tasks = [
      {
        taskId: uid(400),
        title: "Cargar el video",
        required: true,
        dueDate: null,
        overdue: false,
        meetingId: M1,
        meetingTitle: "Domingo completo",
        meetingDate: "2099-12-20",
        teamId: uid(9),
        teamName: "Programa",
      },
    ];
    const html = todo(await render());
    expect(plain(html)).toContain("Además");
    expect(html.indexOf("Cargar el video")).toBeGreaterThan(
      html.indexOf("Además"),
    );
    expect(plain(await render())).toContain("Para hacer · 5");
  });

  it("«Tus fechas» offers «Responder» where the row went, without state pills", async () => {
    extra.my_assignment_calendar = [ROW(1, "2099-12-27"), ROW(2, "2100-01-14")];
    const html = await render();
    const dates = html.slice(html.indexOf('id="fechas-title"'));
    expect(plain(dates)).toMatch(
      /Culto \d (Dom 27\/12|Jue 14\/01) · Conducción/,
    );
    expect(dates).toMatch(
      new RegExp(
        `<a[^>]*class="button button-outline"[^>]*href="/bandeja\\?tab=responder&amp;meeting=${uid(202)}"[^>]*>Responder</a>`,
      ),
    );
    expect(dates).not.toContain('class="st"');
    expect(plain(dates)).toContain("Ver todas las reuniones");
  });

  it("gives «Crear reunión» the primary style only when nothing else asks for it", async () => {
    extra.my_assignment_calendar = [];
    const html = await render();
    expect(html).toMatch(
      /<a[^>]*class="button button-primary[^"]*"[^>]*href="\/cronograma\/nueva\?volver=inicio"/,
    );
  });

  it("with a failed Bandeja read there is no number at all", async () => {
    m.bandeja.mockResolvedValue({ failed: ["pedidos"] });
    const html = await render();
    expect(plain(html)).toContain("No pudimos leer lo que espera tu respuesta");
    expect(plain(html)).not.toContain("Para hacer ·");
    expect(counts(html)).toEqual([]);
  });

  it("draws the count with tokens, next to the other Inicio rules", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).toMatch(
      /\.todo-count \{[^}]*background: var\(--wash\);[^}]*color: var\(--accent\);/,
    );
  });
});
