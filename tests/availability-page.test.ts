import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
import {
  AvailabilityView,
  type AvailabilityQuery,
} from "../src/components/respuestas/availability-view";

const Availability = async ({
  searchParams,
}: {
  searchParams: Promise<AvailabilityQuery>;
}) => AvailabilityView({ access: await m.access(), query: await searchParams });

const me = "00000000-0000-4000-8000-0000000000aa";
const ana = "00000000-0000-4000-8000-0000000000b1";
function setup(
  admin: boolean,
  personId: string | null = null,
  people: unknown[] = [{ id: ana, first_name: "Ana", last_name: "Ficticia" }],
) {
  const tables: Record<string, unknown> = {
    profiles: { person_id: personId, display_name: "Cuenta Ficticia" },
    people,
  };
  const query = (table: string) => {
    const q: Record<string, unknown> = {
      maybeSingle: async () => ({ data: tables[table], error: null }),
      then: (r: (v: unknown) => unknown) =>
        r({ data: tables[table], error: null }),
    };
    for (const k of ["select", "eq", "order"]) q[k] = () => q;
    return q;
  };
  m.rpc.mockImplementation(async (name: string) => ({
    data:
      name === "has_permission"
        ? admin
        : name === "my_person_suggestion"
          ? null
          : [],
    error: null,
  }));
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: me },
    client: { from: query, rpc: m.rpc },
  });
}
const render = async (params: Record<string, string> = {}) =>
  renderToStaticMarkup(
    await Availability({ searchParams: Promise.resolve(params) }),
  );
beforeEach(() => vi.resetAllMocks());

it("offers an unlinked administrator «Vincularme» with the directory", async () => {
  setup(true);
  const html = await render();
  expect(html).toContain("Vincularme");
  expect(html).toContain('name="personId"');
  expect(html).toContain("Ana Ficticia");
  expect(html).not.toContain("Pedir vínculo");
});
it("offers anyone else «Pedir vínculo» as a prepared WhatsApp message", async () => {
  setup(false);
  const html = await render();
  expect(html).toContain("Vinculá tu cuenta para registrar disponibilidad");
  expect(html).toContain("hablá con Admin");
  expect(html).toContain('class="button button-outline"');
  expect(html).toContain("Pedir vínculo");
  expect(html).toContain("elegí a quién enviarlo");
  expect(html).toContain("https://wa.me/?text=");
  expect(html).toContain(encodeURIComponent("Cuenta Ficticia"));
  expect(html).not.toContain("Vincularme");
  expect(html).not.toContain('name="personId"');
  expect(html).not.toContain("Ana Ficticia");
});
it("shows neither when the account is already linked", async () => {
  setup(true, ana);
  const html = await render();
  expect(html).not.toContain("Vincularme");
  expect(html).not.toContain("Pedir vínculo");
  expect(m.rpc).not.toHaveBeenCalledWith("my_person_suggestion");
});

it("links an unlinked account to its own new person instead of a dead end", async () => {
  setup(true);
  const base = m.rpc.getMockImplementation()!;
  m.rpc.mockImplementation(async (name: string, ...rest: unknown[]) =>
    name === "ensure_my_person"
      ? {
          data: { linked: true, reason: "created", personId: ana },
          error: null,
        }
      : base(name, ...rest),
  );
  const html = await render();
  expect(m.rpc).toHaveBeenCalledWith("ensure_my_person");
  expect(html).not.toContain("todavía no está vinculada");
  expect(html).not.toContain("Vincularme");
});

const suggestion = {
  orgId: "00000000-0000-4000-8000-000000000001",
  personId: ana,
  name: "Ana Ficticia",
  source: "contact_email",
};
function suggested(
  admin: boolean,
  data: unknown = suggestion,
  error: unknown = null,
) {
  setup(admin);
  m.rpc.mockImplementation(async (name: string) =>
    name === "my_person_suggestion"
      ? { data, error }
      : { data: name === "has_permission" ? admin : [], error: null },
  );
}
it("offers a one-click server suggestion without a client-selected identity", async () => {
  suggested(false);
  const html = await render();
  expect(m.rpc).toHaveBeenCalledWith("my_person_suggestion");
  expect(html).toContain("Vincular tu cuenta");
  expect(html).toContain("Ana Ficticia");
  expect(html).toContain("Confirmar vínculo");
  expect(html).not.toContain('name="personId"');
  expect(html).not.toContain(ana);
});
it("keeps the admin selector alongside the suggestion", async () => {
  suggested(true);
  const html = await render();
  expect(html).toContain("Confirmar vínculo");
  expect(html).toContain('name="personId"');
  expect(html).toContain("Vincularme");
});
it("keeps the existing help when no suggestion exists", async () => {
  suggested(false, null);
  const html = await render();
  expect(html).toContain("Pedir vínculo");
  expect(html).not.toContain("Confirmar vínculo");
  expect(html).not.toContain('role="alert"');
});
it.each([
  [null, { message: "Database unavailable" }],
  [{ name: "Untrusted partial result" }, null],
])(
  "announces a failed suggestion read without offering confirmation",
  async (data, error) => {
    suggested(false, data, error);
    const html = await render();
    expect(html).toContain('role="alert"');
    expect(html).toContain("No se pudo consultar el vínculo sugerido");
    expect(html).not.toContain("Confirmar vínculo");
    expect(html).toContain("Pedir vínculo");
  },
);

// V2 E13 · D5: a brief notice only after the write succeeded (acta L1841).
it("announces «Disponibilidad actualizada» as a brief toast after a saved change", async () => {
  setup(true, ana);
  for (const ok of ["agregado", "quitado"]) {
    const html = await render({ ok });
    expect(html).toContain('data-flash-toast="Disponibilidad actualizada"');
  }
});
it("shows no success toast on a plain visit or after an error", async () => {
  setup(true, ana);
  expect(await render()).not.toContain("data-flash-toast");
  expect(await render({ error: "guardar" })).not.toContain("data-flash-toast");
});

it("one list for both answers, and the trip form folded below", async () => {
  setup(true, ana);
  const html = await render();
  expect(html).toContain("¿Qué domingos podés?");
  expect(html).toContain("1 toque: puedo");
  expect(html).toContain("2 toques: no puedo");
  expect(html).toContain("Tocá los domingos");
  expect(html).toContain("Vacaciones o viaje");
  for (const name of ["personId", "startsOn", "endsOn", "note"])
    expect(html).toContain(`name="${name}"`);
  expect(html).toContain("Solo la ven");
  expect(html).not.toContain("Vacaciones y viajes");
});

it("offers an administrator with an empty directory «Crear mi persona», not an empty selector", async () => {
  setup(true, null, []);
  const base = m.rpc.getMockImplementation()!;
  m.rpc.mockImplementation(async (name: string, ...rest: unknown[]) =>
    name === "ensure_my_person"
      ? { data: { linked: false, reason: "ambiguous" }, error: null }
      : base(name, ...rest),
  );
  const html = await render();
  expect(html).not.toContain("Elegí una persona");
  expect(html).not.toContain('name="personId"');
  expect(html).toContain("Crear mi persona");
});
it("keeps the selector for an administrator whose directory has people", async () => {
  setup(true);
  const html = await render();
  expect(html).toContain("Elegí una persona");
  expect(html).not.toContain("Crear mi persona");
});
it("never offers «Crear mi persona» to a non administrator", async () => {
  setup(false, null, []);
  const html = await render();
  expect(html).not.toContain("Crear mi persona");
  expect(html).toContain("Pedir vínculo");
});
it("explains a failed creation with a message and no dead end", async () => {
  setup(true, null, []);
  const html = await render({ error: "crear" });
  expect(html).toContain('role="alert"');
  expect(html).toContain("Crear mi persona");
});

it("tells an account without a name to complete its profile first", async () => {
  setup(true, null, []);
  const html = await render({ error: "crear_needs_name" });
  expect(html).toContain("Falta tu nombre en el perfil");
  expect(html).toContain('role="alert"');
});

// 21/12/2026: the answer lives on the day.
const day = (html: string, iso: string) =>
  html.match(new RegExp(`<button[^>]*data-day="${iso}"[^>]*>`))![0];
const absence = (id: string, from: string, to: string, note = null) => ({
  id,
  person_id: ana,
  starts_on: from,
  ends_on: to,
  note,
});
const saved = (offeredError: unknown = null) => {
  setup(true, ana);
  m.rpc.mockImplementation(async (name: string) => ({
    data:
      name === "list_offered_days"
        ? [
            { id: me, person_id: ana, day: "2026-12-27" },
            { id: ana, person_id: ana, day: "2027-01-10" },
          ]
        : name === "list_unavailability"
          ? [
              absence(me, "2027-01-03", "2027-01-03"),
              absence(ana, "2027-01-09", "2027-01-18"),
            ]
          : [],
    error: name === "list_offered_days" ? offeredError : null,
  }));
};
const onDay = async (run: () => Promise<void>) => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-21T15:00:00Z"));
  try {
    await run();
  } finally {
    vi.useRealTimers();
  }
};

it("shows each saved answer on its day, and a trip wins over an earlier «puedo»", () =>
  onDay(async () => {
    saved();
    const html = await render();
    expect(day(html, "2026-12-27")).toContain("diciembre: puedo");
    expect(day(html, "2027-01-03")).toContain('enero: no puedo"');
    expect(day(html, "2027-01-03")).not.toContain("data-trip");
    for (const d of ["2027-01-10", "2027-01-17"]) {
      expect(day(html, d)).toContain("no puedo, por un viaje");
      expect(day(html, d)).toContain("data-trip");
    }
    expect(day(html, "2027-01-24")).toContain("sin avisar");
    expect(html).toContain("Avisado");
    // Only the trip is listed: single days are changed on the list itself.
    expect(html).toContain("Vacaciones y viajes");
    expect(html.match(/aria-label="Quitar /g)).toHaveLength(1);
  }));

it("does not show an incomplete list when the saved days could not be read", () =>
  onDay(async () => {
    saved({ message: "x" });
    const html = await render();
    expect(html).toContain("No se pudieron cargar los días");
    expect(html).not.toContain("data-day=");
  }));
