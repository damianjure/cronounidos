import { beforeEach, expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";

// 30/12/2026: a team Responsable reads the general draft, without editing it.
const m = vi.hoisted(() => ({ access: vi.fn(), nav: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  notFound: vi.fn(),
  usePathname: () => "/cronograma",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
}));
vi.mock("@/lib/meeting-nav", async (original) => ({
  ...(await original<object>()),
  loadPersonasNav: m.nav,
}));
import { LedDraft } from "../src/components/meeting/led-draft";

const id = "11111111-1111-4111-8111-111111111111";
const key = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const block = (n: number, over: object = {}) => ({
  blockKey: key(n),
  name: `Actividad ${n}`,
  kind: "activity",
  durationSeconds: 600,
  teamId: key(50),
  teamName: "Sonido",
  mine: false,
  myTeam: true,
  people: [],
  guests: [],
  parts: [],
  ...over,
});
const draft = {
  title: "Reunión general",
  date: "2027-01-16",
  startLocalTime: "10:00",
  scheduledStart: "2027-01-16T13:00:00+00:00",
  timezone: "America/Argentina/Buenos_Aires",
  personalized: true,
  blocks: [
    block(1, {
      people: [
        {
          personId: key(90),
          name: "Persona Ficticia",
          role: null,
          teamId: key(50),
          teamName: "Sonido",
        },
      ],
    }),
    block(2),
  ],
};
const render = async (data: unknown, error: unknown = null) => {
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: { rpc: async () => ({ data, error }) },
  });
  const { prelude } = await prerender(
    await LedDraft({ id, volver: undefined }),
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
beforeEach(() => {
  vi.clearAllMocks();
  m.nav.mockResolvedValue({ kind: "loaded", data: { canStaff: true } });
});

it("muestra el programa con el aviso, Personas y sin nada para editar", async () => {
  const html = await render(draft);
  expect(html).toContain(
    "Borrador: puede cambiar hasta que Coordinación lo publique.",
  );
  expect(html).toContain("Reunión general");
  expect(html).toContain("Actividad 1");
  expect(html).toContain("10:10");
  expect(html).toContain("Persona Ficticia");
  expect(html).toContain(`href="/cronograma/${id}/personas"`);
  expect(html).toContain(">Mi equipo<");
  expect(html).toContain("<strong>Armado</strong>");
  expect(html).toContain("Falta 1 responsable");
  expect(html).toMatch(/<a class="back-link" href="\/cronograma[^"]*"/);
  expect(html).not.toContain(">Editar<");
  expect(html).not.toContain("/material/");
  expect(html).not.toContain("No encontramos");
});

it("sin acceso a Personas no dibuja esa pestaña", async () => {
  m.nav.mockResolvedValue({ kind: "not-found" });
  expect(await render(draft)).not.toContain("/personas");
});

it("para quien no es Responsable, o sin la función en la base, la reunión no existe", async () => {
  for (const error of [
    { code: "42501", message: "Forbidden" },
    { code: "PGRST202", message: "missing" },
  ]) {
    const html = await render(null, error);
    expect(html).toContain("No encontramos esta reunión");
    expect(html).not.toContain("Borrador");
  }
});

it("una lectura fallida no se disfraza de «no existe»", async () => {
  await expect(
    render(null, { code: "XX000", message: "boom" }),
  ).rejects.toThrow("No se pudo consultar el borrador.");
});
