import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";

const access = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: access }));
vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
import MiServicio from "@/app/(interno)/mi-servicio/page";

const me = "00000000-0000-4000-8000-000000000001";
const other = "00000000-0000-4000-8000-000000000002";
const team = "00000000-0000-4000-8000-000000000003";
const org = "00000000-0000-4000-8000-000000000004";
const row = (
  id: number,
  title: string,
  date: string,
  status: string,
  options: {
    person?: string;
    cancelled?: boolean;
    replaced?: boolean;
    draft?: boolean;
    time?: string;
  } = {},
) => ({
  meeting_id: `10000000-0000-4000-8000-${String(id).padStart(12, "0")}`,
  org_id: org,
  person_id: options.person ?? me,
  replaced_by_id: options.replaced ? other : null,
  position_id: team,
  anchor: null,
  block_assignment_links: [],
  status,
  meeting: {
    status: options.cancelled
      ? "cancelled"
      : options.draft
        ? "draft"
        : "published",
    title: "Título alternativo",
    date,
    revision: options.draft
      ? null
      : {
          id: team,
          title,
          local_date: date,
          scheduled_start: `${date}T${options.time ?? "15:00"}:00Z`,
        },
  },
});

// A row as list_my_availability_requests returns it.
const askRow = {
  team_id: "33333333-3333-4333-8333-333333333333",
  team_name: "Música",
  date: "2027-01-03",
  answer: "pending",
  auto_absence: false,
  responded_at: null,
  role_name: null,
};

function setup(
  opts: {
    assignments?: ReturnType<typeof row>[];
    pending?: boolean;
    failed?: boolean;
    participation?: number;
    participationFailed?: boolean;
  } = {},
) {
  const rpc = vi.fn(async (name: string) => {
    const count = name === "my_participation_count";
    return {
      data: (
        {
          my_team_functions: [
            {
              team_id: team,
              team_name: "Música",
              role_name: "Teclado",
              is_primary: true,
            },
            {
              team_id: team,
              team_name: "Música",
              role_name: "Voz",
              is_primary: false,
            },
          ],
          list_my_availability_requests: [
            { ...askRow, date: "2027-01-03", answer: "can" },
            { ...askRow, date: "2027-01-10", auto_absence: true },
            ...(opts.pending ? [{ ...askRow, date: "2027-01-17" }] : []),
          ],
          list_unavailability: [],
          list_offered_days: [],
          list_askable_teams: [],
          my_participation_count: opts.participation ?? 0,
        } as Record<string, unknown>
      )[name],
      error: count && opts.participationFailed ? { message: "failed" } : null,
    };
  });
  const from = vi.fn((table: string) => {
    const filters: Record<string, unknown> = {};
    const result = () => ({
      error:
        table === "assignments" && opts.failed ? { message: "failed" } : null,
      data:
        table === "assignments"
          ? (opts.assignments ?? []).filter((item) =>
              Object.entries(filters).every(([key, value]) =>
                key === "meeting.status"
                  ? (value as string[]).includes(item.meeting.status)
                  : item[key as keyof typeof item] === value,
              ),
            )
          : table === "team_memberships"
            ? [{ team_id: team }, { team_id: other }]
            : table === "teams"
              ? [
                  { id: team, name: "Música" },
                  { id: other, name: "Multimedia" },
                ]
              : [],
    });
    const query = {
      select: () => query,
      eq: (key: string, value: unknown) => {
        filters[key] = value;
        return query;
      },
      is: (key: string, value: unknown) => {
        filters[key] = value;
        return query;
      },
      in: (key: string, value: unknown) => {
        if (table === "assignments") filters[key] = value;
        return query;
      },
      order: () => query,
      range: async () => result(),
      then: (resolve: (value: unknown) => unknown) => resolve(result()),
      maybeSingle: async () => ({
        data:
          table === "profiles"
            ? {
                person_id: me,
                first_name: "Luz",
                last_name: "Ficticia",
                display_name: "Otro nombre",
              }
            : { first_name: "Luz", last_name: "Ficticia" },
        error: null,
      }),
    };
    return query;
  });
  access.mockResolvedValue({
    state: "approved",
    user: { id: "u" },
    orgId: org,
    client: { from, rpc },
  });
  return { from, rpc };
}

async function page(params = {}) {
  return MiServicio({ searchParams: Promise.resolve(params) });
}

async function render(params = {}) {
  const { prelude } = await prerender(await page(params));
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-25T02:00:00Z")); // 24 en Buenos Aires
});
afterEach(() => vi.useRealTimers());

it("lists only own current dates and confirmed past ones, and shows the participation count", async () => {
  const { rpc } = setup({
    participation: 1,
    assignments: [
      row(1, "Confirmada antigua", "2025-12-28", "confirmed"),
      row(2, "Confirmada este año", "2026-11-23", "confirmed"),
      row(2, "Confirmada este año", "2026-11-23", "confirmed"),
      row(3, "Pasada sin confirmar", "2026-11-22", "pending"),
      row(4, "Otro servidor", "2026-11-23", "confirmed", { person: other }),
      row(5, "Reemplazada", "2026-11-24", "confirmed", { replaced: true }),
      row(6, "Cancelada", "2026-11-24", "confirmed", { cancelled: true }),
      row(7, "Rechazada", "2026-11-24", "unavailable"),
      row(8, "Confirmada futura", "2026-11-26", "confirmed"),
      row(9, "Primera fecha local", "2026-11-24", "pending"),
      row(9, "Primera fecha local", "2026-11-24", "unavailable"),
      row(10, "Borrador privado", "2026-11-24", "confirmed", { draft: true }),
      row(11, "Segunda fecha local", "2026-11-24", "unsure", { time: "16:00" }),
    ],
  });
  const html = await render();
  expect(html).toContain("<h1>Mi servicio</h1>");
  expect(html).toContain("Luz Ficticia");
  expect(html).toContain("Música");
  expect(html).toContain("Multimedia");
  expect(html).toContain("Función principal");
  expect(html).toContain("<dt>Este año</dt><dd>1</dd>");
  expect(html).toContain("<dt>Última</dt><dd>23 nov</dd>");
  expect(html).toContain("<dt>Próxima</dt><dd>24 nov</dd>");
  expect(html).toContain("Cuentan las reuniones pasadas donde participaste");
  expect(rpc).toHaveBeenCalledWith("my_participation_count", {
    p_org: org,
    p_year: 2026,
  });
  expect(html).toContain('aria-current="page" href="/mi-servicio"');
  expect(html.match(/Primera fecha local/g)).toHaveLength(1);
  expect(html.match(/Confirmada este año/g)).toHaveLength(1);
  expect(html.indexOf("Primera fecha local")).toBeLessThan(
    html.indexOf("Segunda fecha local"),
  );
  expect(html.indexOf("Segunda fecha local")).toBeLessThan(
    html.indexOf("Confirmada futura"),
  );
  expect(html.indexOf("Confirmada este año")).toBeLessThan(
    html.indexOf("Confirmada antigua"),
  );
  for (const hidden of [
    "Pasada sin confirmar",
    "Otro servidor",
    "Reemplazada",
    "Cancelada",
    "Rechazada",
    "Borrador privado",
    "Te falta",
  ])
    expect(html).not.toContain(hidden);
});

it("outside Disponibilidad a pending query is only a dot on that tab", async () => {
  setup({ pending: true });
  for (const params of [{}, { tab: "funciones" }]) {
    const html = await render(params);
    expect(html).not.toContain("Te falta");
    expect(html).toMatch(
      /Disponibilidad<span class="notice-dot" aria-hidden="true"><\/span><span class="sr-only"> pendiente<\/span><\/a>/,
    );
  }
});

it("has no dot without a pending query", async () => {
  setup();
  const html = await render({ tab: "disponibilidad" });
  expect(html).not.toContain("notice-dot");
  expect(html).not.toContain("Te falta");
});

it("shows Te falta under the tabs of Disponibilidad and links to the answer", async () => {
  setup({ pending: true });
  const html = await render({ tab: "disponibilidad" });
  expect(html.indexOf("Te falta")).toBeGreaterThan(html.indexOf("</nav>"));
  expect(html).toContain("Te falta");
  expect(html).toContain("1 consulta de disponibilidad por responder");
  // The attention border: it still needs the person.
  expect(html).toMatch(
    /<section class="panel" data-attention="true" aria-labelledby="service-pending-title">/,
  );
  expect(html).toContain('href="/bandeja?tab=responder#disponibilidad"');
});

it("shows dashes and zero with no assignments at all", async () => {
  setup();
  const html = await render();
  expect(html).toContain("<dt>Este año</dt><dd>0</dd>");
  expect(html).toContain("<dt>Última</dt><dd>—</dd>");
  expect(html).toContain("<dt>Próxima</dt><dd>—</dd>");
});

it("Disponibilidad keeps only the personal controls and never honors a persona override", async () => {
  const { rpc } = setup({ pending: true });
  const html = await render({
    tab: "disponibilidad",
    persona: other,
    ok: "agregado",
    t: "1",
  });
  expect(html).toContain(
    'aria-current="page" href="/mi-servicio?tab=disponibilidad"',
  );
  expect(html).toContain("¿Qué domingos podés?");
  expect(html).toContain("Vacaciones o viaje");
  // The three numbers belong to «Mis fechas».
  expect(html).not.toContain("<dt>Última</dt>");
  expect(html).not.toContain("Ver consultas en la Bandeja");
  expect(html).toContain('data-flash-toast="Disponibilidad actualizada"');
  expect(html).not.toContain("¿Podés servir en estas fechas?");
  expect(html).not.toContain(other);
  expect(rpc).toHaveBeenCalledWith("list_unavailability", { p_person: me });
  expect(rpc).not.toHaveBeenCalledWith("list_unavailability", {
    p_person: other,
  });
});

it("Funciones lists role names and teams without a role, without editable membership", async () => {
  const { rpc } = setup();
  const html = await render({ tab: "funciones" });
  expect(html).toContain(
    'aria-current="page" href="/mi-servicio?tab=funciones"',
  );
  expect(html).toContain("Teclado");
  expect(html).toContain("Voz");
  expect(html).toContain("Multimedia");
  expect(html).toContain("Sin función asignada");
  expect(html).not.toContain("<form");
  expect(rpc).toHaveBeenCalledWith("my_team_functions");
  expect(rpc).not.toHaveBeenCalledWith(
    "list_unavailability",
    expect.anything(),
  );
});

it("keeps a failed history read distinct from zero assignments", async () => {
  setup({ failed: true });
  const html = await render();
  expect(html).toContain("No se pudo cargar");
  expect(html).toContain("Reintentar");
  expect(html).not.toContain("<dt>Este año</dt><dd>0</dd>");
});

it("fails only the count cell when the participation read fails, never as zero", async () => {
  setup({ participationFailed: true });
  const html = await render();
  expect(html).toContain("<dt>Este año</dt><dd>No se pudo cargar</dd>");
  expect(html).toContain("Próxima");
  expect(html).toContain("Última");
  expect(html).not.toContain("<dt>Este año</dt><dd>0</dd>");
  expect(html).not.toContain("Reintentar");
});

it("never gets personal data with an unapproved account", async () => {
  const { from, rpc } = setup();
  access.mockResolvedValue({ state: "pending", client: { from, rpc } });
  expect(await page()).toBeNull();
  expect(from).not.toHaveBeenCalled();
  expect(rpc).not.toHaveBeenCalled();
});
