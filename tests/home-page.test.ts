import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({ rpc: vi.fn(), access: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/public", () => ({
  publicClient: () => ({ rpc: m.rpc }),
}));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
import Home from "../src/app/page";

const TZ = "America/Argentina/Buenos_Aires";
const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const block = (
  meeting: string,
  startsAt: string,
  minutes: number,
  order: number,
) => ({
  meeting_id: meeting,
  activity: `Actividad ${order}`,
  starts_at: startsAt,
  duration_seconds: minutes * 60,
  timezone: TZ,
  sort_order: order,
  is_free: false,
});
const agenda = [
  block(A, "2026-11-08T13:00:00.000Z", 60, 0),
  block(A, "2026-11-08T14:00:00.000Z", 60, 1),
  block(B, "2026-11-15T13:00:00.000Z", 90, 0),
];
const answer = (rows: unknown[]) =>
  m.rpc.mockImplementation(async (name: string) =>
    name === "public_agenda"
      ? { data: rows, error: null }
      : { data: [], error: null },
  );
const render = async () =>
  renderToStaticMarkup(await Home({ searchParams: Promise.resolve({}) }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-05T12:00:00.000Z"));
  m.access.mockResolvedValue({ state: "anonymous" });
  answer(agenda);
});
afterEach(() => vi.useRealTimers());

it("shows the next meeting as a card and the others under «Después»", async () => {
  const html = await render();
  expect(html).toContain("Próxima");
  expect(html).toContain("Domingo 8 de noviembre");
  expect(html).toContain("10:00");
  expect(html).not.toContain("Duración");
  expect(html).toContain(`href="/reuniones/${A}"`);
  expect(html).toContain("Ver horario completo");
  expect(html).toContain("Después");
  expect(html).toContain("Domingo 15 de noviembre");
  expect(html).toContain(`href="/reuniones/${B}"`);
});

// E8 · option 16 (owner, 07/12/2026): the public program of the next meeting
// is in view; the following meetings stay one row each, without their blocks.
it("lists the public program of the next meeting only", async () => {
  const html = await render();
  const program = html.slice(html.indexOf('class="upcoming-program"'));
  const items =
    program.slice(0, program.indexOf("</ol>")).split("<li").length - 1;
  expect(program).toContain("El programa");
  expect(items).toBe(2);
  expect(program).toContain("Actividad 1");
});

it("invites a visitor to sign in", async () => {
  const html = await render();
  expect(html.replace(/<[^>]+>/g, "")).toContain(
    "¿Servís en un equipo? Ingresar",
  );
  expect(html).toContain('href="/ingresar"');
});

it.each(["approved", "pending"])(
  "does not offer «Ingresar» to a signed-in account (%s)",
  async (state) => {
    m.access.mockResolvedValue({ state, user: { id: "u" } });
    const html = await render();
    expect(html).not.toContain("Ingresar");
    expect(html).toContain("Próxima");
  },
);

it("keeps the agenda when the session cannot be checked", async () => {
  m.access.mockRejectedValue(new Error("No se pudo verificar la sesión."));
  const html = await render();
  expect(html).toContain("Próxima");
  expect(html).toContain('href="/ingresar"');
});

it("explains an empty agenda and offers «Ingresar»", async () => {
  answer([]);
  const html = await render();
  expect(html).toContain("Sin reuniones por ahora");
  expect(html).toContain(
    "Los líderes publican cada reunión unos días antes. Volvé a mirar pronto.",
  );
  expect(html).toContain('href="/ingresar"');
  expect(html).not.toContain("Próxima");
});

it("keeps the load error visible and does not claim there are no meetings", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
  const html = await render();
  expect(html).toContain("No pudimos cargar la agenda");
  expect(html).not.toContain("Sin reuniones por ahora");
});

it("marks the running activity on the next meeting", async () => {
  vi.setSystemTime(new Date("2026-11-08T14:30:00.000Z"));
  m.rpc.mockImplementation(async (name: string) =>
    name === "public_agenda"
      ? { data: agenda, error: null }
      : {
          data: [{ meeting_id: A, activity: "Actividad 1", sort_order: 1 }],
          error: null,
        },
  );
  const html = await render();
  expect(html).toContain("Ahora");
  expect(html).toContain("Actividad 1");
});

// 22/12/2026: the installed app and «Volver al inicio» open `/?ir=inicio`.
it("sends an approved account that asks for its own home to «Inicio»", async () => {
  m.access.mockResolvedValue({ state: "approved", user: { id: "u" } });
  await expect(
    Home({ searchParams: Promise.resolve({ ir: "inicio" }) }),
  ).rejects.toMatchObject({ digest: expect.stringContaining(";/inicio;") });
});

it.each(["anonymous", "pending"])(
  "keeps the public agenda for %s even when it asks for its own home",
  async (state) => {
    m.access.mockResolvedValue({ state, user: { id: "u" } });
    const html = renderToStaticMarkup(
      await Home({ searchParams: Promise.resolve({ ir: "inicio" }) }),
    );
    expect(html).toContain("Próxima");
  },
);

it("an approved account still reads the public agenda at «/»", async () => {
  m.access.mockResolvedValue({ state: "approved", user: { id: "u" } });
  expect(await render()).toContain("Próxima");
});
