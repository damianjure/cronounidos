import { beforeEach, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  roles: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
// The Bandeja's number has its own tests; here nothing waits for an answer.
vi.mock("@/lib/bandeja-load", () => ({
  loadBandeja: async () => ({ failed: [] }),
}));
vi.mock("@/lib/auth-pages", () => ({ resumeMemberLink: vi.fn() }));
vi.mock("@/lib/nav-context", () => ({ loadNavContext: m.roles }));
import Inicio from "../src/app/(interno)/inicio/page";

const id = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const meeting = {
  id: id(90),
  date: "2099-11-01",
  title: "Reunión dominical",
  status: "published",
};
const pending = (n: number, body: string) => ({
  id: id(n),
  meetingId: meeting.id,
  meetingTitle: meeting.title,
  date: meeting.date,
  body,
  state: "pending",
  answer: null,
  sender: "Multimedia",
  to: "Pastor",
  answeredBy: null,
  canAnswer: true,
});
const personal = pending(1, "¿Qué versículos leemos?");
const team = { ...pending(2, "¿Qué canción preparamos?"), to: "Música" };
const notOwed = {
  ...pending(3, "Pedido que no puedo responder"),
  canAnswer: false,
};
const answered = {
  ...pending(4, "Pedido ya resuelto"),
  state: "answered",
  answer: "Listo",
  canAnswer: false,
};
const rows: Record<string, unknown> = {};
let live = false;

beforeEach(() => {
  vi.resetAllMocks();
  live = false;
  for (const key of Object.keys(rows)) delete rows[key];
  rows.list_requests = [];
  m.roles.mockResolvedValue({ admin: false, special: "consulta", areas: [] });
  m.rpc.mockImplementation(async (name: string) => ({
    data: rows[name] ?? (name === "my_assignment_calendar" ? [] : null),
    error: null,
  }));
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "user" },
    client: {
      rpc: (name: string, args?: unknown) => m.rpc(name, args),
      from(table: string) {
        const result = {
          data: table === "meeting_list" ? [meeting] : [],
          count: 0,
          error: null,
        };
        const query = {
          select: () => query,
          eq: () => query,
          gte: () => query,
          in: () => query,
          not: () => query,
          is: () => query,
          order: () => query,
          limit: () => query,
          then: (resolve: (value: typeof result) => unknown) =>
            Promise.resolve(result).then(resolve),
          maybeSingle: async () => ({
            data:
              table === "meeting_live_state" && live
                ? { status: "running" }
                : null,
            error: null,
          }),
        };
        return query;
      },
    },
  });
});

const home = async () => renderToStaticMarkup(await Inicio({}));
const requestHref = (request: string) =>
  `/bandeja?tab=responder#pedido-${request}`;

it("Inicio cuenta y enlaza solo pedidos pendientes que esta persona puede responder", async () => {
  rows.list_requests = [personal, notOwed, answered, team];
  const html = await home();
  expect(html).toContain("Te piden una respuesta");
  expect(html).toContain(">2 pedidos<");
  for (const row of [personal, team]) {
    expect(html).toContain(`href="${requestHref(row.id)}"`);
    expect(html).toContain(row.body);
  }
  for (const row of [notOwed, answered]) {
    expect(html).not.toContain(row.id);
    expect(html).not.toContain(row.body);
  }
  expect(html).not.toContain("Próxima reunión · ");
  expect(m.rpc).toHaveBeenCalledWith("list_requests", undefined);
});

it("el enlace de Inicio llega a la fila exacta al abrir «Me piden»", async () => {
  rows.list_requests = [team, personal, notOwed, answered];
  const link = (await home()).match(
    new RegExp(`href="([^"]+#pedido-${personal.id})"`),
  );
  expect(link?.[1]).toBe(requestHref(personal.id));
  // «Responder» keeps the `#pedido-<id>` anchor of each row.
  const { requestsIn } = await import("@/lib/entre-equipos");
  const { RequestItem } = await import("@/components/requests/request-item");
  const listed = requestsIn(
    [team, personal, notOwed, answered] as never,
    "me-piden",
  );
  const html = renderToStaticMarkup(
    createElement(
      "ul",
      null,
      ...listed.map((request) =>
        createElement(RequestItem, {
          key: request.id,
          request,
          folder: "me-piden",
        }),
      ),
    ),
  );
  const row = html
    .split("</li>")
    .find((part) => part.includes(`id="pedido-${personal.id}"`));
  expect(row).toContain(personal.body);
  expect(html).not.toContain(`id="pedido-${notOwed.id}"`);
  expect(html).not.toContain(`id="pedido-${answered.id}"`);
  expect(html).not.toContain("Elegir quién");
  // The request of a post leads to choosing who covers it.
  const post = renderToStaticMarkup(
    createElement(RequestItem, {
      request: { ...listed[0]!, aboutPost: true },
      folder: "me-piden",
    }),
  );
  expect(post).toContain(
    `href="/cronograma/${listed[0]!.meetingId}/personas">Elegir quién</a>`,
  );
});

it("un pedido y una invitación comparten la misma tarjeta y el total", async () => {
  rows.list_requests = [personal];
  rows.my_invitation_offers = [
    {
      id: id(5),
      team_id: id(6),
      team: "Multimedia",
      level: "collaborator",
      expires_at: "2099-12-01T00:00:00Z",
      invited_by: null,
    },
  ];
  const html = await home();
  expect(html.match(/Te piden una respuesta/g)).toHaveLength(1);
  expect(html).toContain(">2 respuestas pendientes<");
  expect(html).toContain(`href="${requestHref(personal.id)}"`);
  expect(html).toContain(">Aceptar<");
  expect(html).toContain(">Rechazar<");
});

it("el Pastor sin pedidos por responder ve la próxima reunión visible", async () => {
  rows.list_requests = [notOwed, answered];
  const html = await home();
  expect(html).not.toContain("Te piden una respuesta");
  expect(html).toContain("Próxima reunión · ");
  expect(html).toContain(`href="/cronograma/${meeting.id}/ver?volver=inicio"`);
  expect(html).not.toContain("Estás al día");
});

it("un pedido no desplaza una reunión en vivo", async () => {
  rows.list_requests = [personal];
  expect(await home()).toContain(">1 pedido<");
  live = true;
  const html = await home();
  expect(html).toContain("Reunión en curso");
  expect(html).not.toContain("Te piden una respuesta");
  expect(html).not.toContain(requestHref(personal.id));
});

it("una sesión no aprobada no consulta ni muestra pedidos", async () => {
  m.access.mockResolvedValue({ state: "pending" });
  rows.list_requests = [personal];
  expect(await home()).toBe("");
  expect(m.rpc).not.toHaveBeenCalled();
});

it("un fallo de lectura no publica las filas devueltas con el error", async () => {
  const base = m.rpc.getMockImplementation()!;
  m.rpc.mockImplementation(async (name: string) =>
    name === "list_requests"
      ? { data: [personal], error: { message: "Error interno" } }
      : base(name),
  );
  const html = await home();
  expect(html).not.toContain(personal.body);
  expect(html).not.toContain("Error interno");
  expect(html).toContain("No se pudo cargar");
  expect(html).toContain("Reintentar");
  expect(html).toContain(`href="/cronograma/${meeting.id}/ver?volver=inicio"`);
});

it("a request I sent myself is not waiting for my answer on Inicio", async () => {
  rows.list_requests = [{ ...team, mine: true }];
  const html = await home();
  expect(html).not.toContain("Te piden una respuesta");
  expect(html).not.toContain(team.body);
});

// Owner, 04/12/2026: alone in the team, my own request does ask me.
it("my own request asks me when nobody else of that team can answer", async () => {
  rows.list_requests = [{ ...team, mine: true, alone: true }];
  const html = await home();
  expect(html).toContain("Te piden una respuesta");
  expect(html).toContain(team.body);
});

it("«Me piden» hides my own request when the team has more people", async () => {
  const { requestsIn } = await import("@/lib/entre-equipos");
  const base = { state: "pending", canAnswer: true } as never as object;
  const pick = (o: object) =>
    requestsIn([{ ...base, ...o }] as never, "me-piden").length;
  expect(pick({ mine: true, alone: false })).toBe(0);
  expect(pick({ mine: true, alone: true })).toBe(1);
  expect(pick({ mine: false, alone: false })).toBe(1);
  // It stays among what I asked, where its answer can be followed.
  expect(
    requestsIn([{ ...base, mine: true, alone: false }] as never, "pedi"),
  ).toHaveLength(1);
});

it("Pedidos offers no answer form on my own request when others can answer", async () => {
  const { readFileSync } = await import("node:fs");
  const page = readFileSync("src/components/requests/request-item.tsx", "utf8");
  expect(page).toContain("{asksMe(r) && (");
  expect(page).not.toContain("{r.canAnswer && (");
});

it("the number of «Responder» counts only what «Me piden» lists", async () => {
  // pendingToAnswer went with the old Pedidos tab; the Bandeja reads «Me piden».
  const { requestsIn } = await import("@/lib/entre-equipos");
  const base = { state: "pending", canAnswer: true };
  expect(
    requestsIn(
      [
        { ...base, mine: true, alone: false },
        { ...base, mine: false },
      ] as never,
      "me-piden",
    ),
  ).toHaveLength(1);
});
