import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  roles: vi.fn(),
  upcoming: [] as unknown[],
  notifications: 0,
  name: "Ana Pérez" as string | null,
  live: null as string | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
// The Bandeja's number has its own tests; here nothing waits for an answer.
vi.mock("@/lib/bandeja-load", () => ({
  loadBandeja: async () => ({ failed: [] }),
}));
vi.mock("@/lib/nav-context", () => ({ loadNavContext: m.roles }));
vi.mock("@/app/auth/actions", () => ({ signOut: vi.fn() }));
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
const T2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const areaRow = (teamId: string, name: string, over = {}) => ({
  teamId,
  name,
  state: "pending",
  required: 3,
  requiredDone: 0,
  ...over,
});
const upcoming = [
  { id: M1, title: "Reunión dominical", date: "2099-11-01", status: "draft" },
  {
    id: M2,
    title: "Reunión siguiente",
    date: "2099-11-08",
    status: "published",
  },
];
const admin = { admin: true, special: null, areas: [] };

beforeEach(() => {
  vi.resetAllMocks();
  m.upcoming = upcoming;
  m.notifications = 0;
  m.name = "Ana Pérez";
  m.live = null;
  m.roles.mockResolvedValue(admin);
  m.rpc.mockImplementation(async (name: string) => {
    if (name === "area_overview")
      return {
        data: [
          areaRow(T1, "Anfitriones"),
          areaRow(T2, "Música", { state: "ready", requiredDone: 3 }),
        ],
        error: null,
      };
    if (name === "my_assignment_calendar") return { data: [], error: null };
    if (name === "my_welcome") return { data: null, error: null };
    if (name === "onboarding_counts") return { data: null, error: null };
    return { data: true, error: null };
  });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "user", email: "qa@cronounidos.invalid" },
    client: {
      rpc: (name: string, args: unknown) => m.rpc(name, args),
      from: (table: string) => {
        if (table === "personal_notifications")
          return {
            select: () => ({
              is: () =>
                Promise.resolve({ error: null, count: m.notifications }),
            }),
          };
        if (table === "meeting_live_state")
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: () =>
                  Promise.resolve({
                    data: m.live ? { status: m.live } : null,
                    error: null,
                  }),
              }),
            }),
          };
        if (table === "profiles")
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: () =>
                  Promise.resolve({
                    data: m.name === null ? null : { display_name: m.name },
                    error: null,
                  }),
              }),
            }),
          };
        const chain = {
          select: () => chain,
          eq: () => chain,
          gte: () => chain,
          in: () => chain,
          order: () => chain,
          limit: () => Promise.resolve({ data: m.upcoming, error: null }),
        };
        return chain;
      },
    },
  });
});
const render = async () => renderToStaticMarkup(await Dashboard({}));
const plain = (html: string) =>
  html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

it("greets by first name and keeps the page title", async () => {
  const html = await render();
  expect(plain(html)).toContain("Hola, Ana");
  expect(html).toContain("<h1>Inicio</h1>");
});

it("does not greet an account that has no name yet", async () => {
  m.name = "Nueva cuenta";
  expect(plain(await render())).not.toContain("Hola,");
});

it("the main card shows the draft pill, the date and how many areas are ready", async () => {
  const html = await render();
  expect(html).toContain("Borrador · sin publicar");
  expect(html).toContain("Reunión dominical");
  expect(plain(html)).toContain("Equipos listos 1 de 2");
  expect(html).toContain('role="progressbar"');
  expect(html).toContain('aria-valuenow="1"');
  expect(html).toContain('aria-valuemax="2"');
});

it("«Completar equipos pendientes» opens the first pending area for that meeting", async () => {
  const html = await render();
  expect(html).toContain("Completar equipos pendientes");
  expect(html).toContain(`href="/mi-area?area=${T1}&amp;meeting=${M1}"`);
});

it("offers no completion button when every area is ready", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "area_overview"
      ? {
          data: [
            areaRow(T1, "Anfitriones", { state: "ready", requiredDone: 3 }),
          ],
          error: null,
        }
      : name === "my_assignment_calendar" || name === "my_welcome"
        ? { data: name === "my_welcome" ? null : [], error: null }
        : { data: true, error: null },
  );
  expect(await render()).not.toContain("Completar equipos pendientes");
});

it("«Para hacer» never repeats the pending teams, and the feedback count left for the Bandeja", async () => {
  m.notifications = 1;
  const html = await render();
  // Owner, 04/12/2026: the card already says it.
  expect(plain(html)).not.toContain("equipo pendiente");
  // The unread count is no longer read for Inicio: the Bandeja's number
  // (tests/inicio-tres-bloques.test.ts) counts the feedback to answer.
  expect(plain(html)).not.toContain("feedback sin responder");
  expect(html).not.toContain("pendientes ›");
});

it("the areas are only on the card («Equipos listos 1 de 2»): no fold of chips, never «Sin tareas necesarias»", async () => {
  const html = await render();
  // Their state by team lives in the meeting's «Personas» (the button below).
  expect(plain(html)).toContain("Equipos listos 1 de 2");
  expect(html).not.toContain("Anfitriones · 0/3");
  expect(html).not.toContain('id="areas-title"');
  expect(html).not.toContain("Sin tareas necesarias");
  expect(html).not.toContain("Preparación por área");
});

it("«Próximas reuniones» lists the meetings after the main one", async () => {
  const html = await render();
  const rest = html.slice(html.indexOf("Próximas reuniones"));
  expect(html).toContain("Próximas reuniones");
  expect(rest).toContain("Reunión siguiente");
  expect(rest).not.toContain("Reunión dominical");
});

it("says so when there is no meeting after the main one", async () => {
  m.upcoming = [upcoming[0]];
  const html = await render();
  // Areas are still pending, so «Nada pendiente» would contradict the page;
  // the wireframe drops the «No hay más reuniones» line that said the obvious.
  expect(plain(html)).not.toContain("Nada pendiente");
  expect(plain(html)).not.toContain("No hay más reuniones próximas");
});

it("a Responsable without admin rights has no «Equipo» row on Inicio: it is in the menu", async () => {
  m.roles.mockResolvedValue({
    admin: false,
    special: null,
    areas: [{ teamId: T1, name: "Anfitriones", level: "responsible" }],
  });
  const html = await render();
  expect(html).not.toContain('href="/mi-area"');
  expect(html).not.toContain("<strong>Equipo</strong>");
  // Not an admin: no area overview, no completion button.
  expect(html).not.toContain("Completar equipos pendientes");
});

it("an Integrante does not get that link", async () => {
  m.roles.mockResolvedValue({
    admin: false,
    special: null,
    areas: [{ teamId: T1, name: "Anfitriones", level: "collaborator" }],
  });
  expect(await render()).not.toContain('href="/mi-area"');
});

it("with the meeting running, the primary action is «Abrir en vivo» and the areas link stays secondary", async () => {
  m.live = "running";
  const html = await render();
  expect(html).toContain("Reunión en curso");
  expect(html).toMatch(
    new RegExp(`href="/en-vivo/${M1}"[^>]*>[\\s\\S]*Abrir en vivo`),
  );
  expect(html).toContain("Completar equipos pendientes");
  expect(html.indexOf("Abrir en vivo")).toBeLessThan(
    html.indexOf("Completar equipos pendientes"),
  );
});

it("without a running meeting there is no «Abrir en vivo»", async () => {
  expect(await render()).not.toContain("Abrir en vivo");
});

// Owner, 04/12/2026: with several teams pending the button opens the list
// instead of picking the first one; the list is the meeting's «Personas».
it("with several pending teams the button opens the whole list", async () => {
  const base = m.rpc.getMockImplementation()!;
  m.rpc.mockImplementation(async (name: string) =>
    name === "area_overview"
      ? {
          data: [areaRow(T1, "Anfitriones"), areaRow(T2, "Música")],
          error: null,
        }
      : base(name),
  );
  const html = await render();
  const button = html.match(/<a[^>]*>Completar equipos pendientes<\/a>/)?.[0];
  expect(button).toContain(`href="/cronograma/${M1}/personas"`);
});

const blockedMail = (blockedSince: string | null) => {
  const base = m.rpc.getMockImplementation()!;
  m.rpc.mockImplementation(async (name: string, args: unknown) =>
    name === "mail_provider_status"
      ? {
          data: {
            blockedSince,
            timezone: "America/Argentina/Buenos_Aires",
            failed: 0,
            review: 0,
          },
          error: null,
        }
      : base(name, args),
  );
};
const BLOCKED_SENTENCE =
  "El correo está frenado desde las 14:20: revisá la clave o el crédito del proveedor";

const onDay = (iso: string) => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(iso));
};
afterEach(() => vi.useRealTimers());

it("says the day when the block did not start today", async () => {
  onDay("2026-12-22T12:00:00Z");
  blockedMail("2026-12-21T17:20:00Z");
  expect(plain(await render())).toContain(
    "El correo está frenado desde el lun 21 dic a las 14:20:",
  );
});

it("tells Admin that mail is blocked, with the way to Diagnóstico", async () => {
  onDay("2026-12-22T20:00:00Z");
  blockedMail("2026-12-22T17:20:00Z");
  const html = await render();
  expect(plain(html)).toContain(BLOCKED_SENTENCE);
  expect(html).toContain('href="/administracion/diagnostico"');
});

it("says nothing about mail while it is not blocked", async () => {
  blockedMail(null);
  expect(await render()).not.toContain("El correo está frenado");
});

it("never tells anyone else, nor even asks", async () => {
  blockedMail("2026-12-22T17:20:00Z");
  const base = m.rpc.getMockImplementation()!;
  m.rpc.mockImplementation(async (name: string, args: unknown) =>
    name === "has_permission" ? { data: false, error: null } : base(name, args),
  );
  expect(await render()).not.toContain("El correo está frenado");
  expect(m.rpc.mock.calls.map((c) => c[0])).not.toContain(
    "mail_provider_status",
  );
});
