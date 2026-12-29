import { prerender } from "react-dom/static";
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/app/(interno)/disponibilidad/actions", () => ({
  requestAvailability: vi.fn(),
  requestAvailabilityFromBase: vi.fn(),
  resendAvailability: vi.fn(),
}));
vi.mock("@/app/(interno)/mi-area/equipo/actions", () => ({
  consultFormation: vi.fn(),
}));
vi.mock("@/components/team/request-days-action", () => ({
  requestTeamDays: vi.fn(),
}));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import { TeamAvailability } from "@/components/team/team-availability";
import { argentinaDate } from "@/lib/schedule-list";

const T = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const P = "33333333-3333-4333-8333-333333333333";

let absences: unknown[] = [];
const access = {
  orgId: "o",
  client: {
    rpc: async (name: string) => ({
      error: null,
      data:
        name === "list_askable_teams"
          ? [{ teamId: T, name: "Media" }]
          : name === "team_askable_people"
            ? [
                {
                  person_id: P,
                  name: "Ana Prueba",
                  role_id: P,
                  role_name: "Letras",
                  is_primary: true,
                },
              ]
            : name === "team_absences"
              ? absences
              : [],
    }),
    from: () => {
      const c: Record<string, unknown> = {};
      c.select = c.eq = c.is = c.order = c.gte = c.not = c.limit = () => c;
      c.then = (ok: (v: unknown) => unknown) =>
        Promise.resolve({
          data: [
            {
              id: B,
              name: "Jueves",
              team_id: null,
              weekdays: [4],
              start_local_time: "20:00:00",
            },
          ],
          error: null,
        }).then(ok);
      return c;
    },
  },
};

const render = async (
  from?: string,
  extra: { ok?: string; error?: string; access?: unknown } = {},
) => {
  const { prelude } = await prerender(
    await TeamAvailability({
      access: (extra.access ?? access) as never,
      formations: [],
      titled: true,
      from,
      ok: extra.ok,
      error: extra.error,
    }),
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
const count = (html: string, text: string) => html.split(text).length - 1;

it("asks once: one form, one button and the functions folded", async () => {
  const html = await render();
  expect(count(html, "Preguntar a todo el equipo")).toBe(1);
  // One form per option; each one sends once.
  expect(count(html, "<form")).toBe(2);
  expect(html).toContain("<summary>Otro día o para una función</summary>");
  expect(html).toContain("<legend>Para qué función</legend>");
  expect(html).toContain('name="extra"');
  expect(html).toContain("¿Para qué reunión?");
  expect(html).toMatch(
    /class="day-pill"><input type="checkbox" aria-label="domingo \d+ de [a-z]+" name="dates"/,
  );
  expect(html).toMatch(/role="group" aria-labelledby="[^"]+"/);
  expect(html).not.toContain('name="baseId"');
  expect(html).toContain(`desde=${B}`);
});

it("takes the dates and the action from the chosen habitual meeting", async () => {
  const html = await render(B);
  expect(count(html, "Preguntar a todo el equipo")).toBe(1);
  expect(html).toContain(`name="baseId" value="${B}"`);
  expect(html).toContain("Jueves · 20:00");
  // The database refuses days outside the meeting's weekdays: no free day.
  expect(html).not.toContain('name="extra"');
  expect(html).toContain("<summary>Para una función</summary>");
  expect(html).toContain("Consultar no crea la reunión.");
});

it("shows the «no puedo» days from the start, without querying a date", async () => {
  const day = (n: number) =>
    new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  absences = [
    { person_id: P, name: "Ana Prueba", starts_on: day(3), ends_on: day(5) },
  ];
  const html = await render();
  expect(html).toContain("Marcaron «no puedo»");
  expect(html).toContain("Ana Prueba");
  expect(html).toContain("No disponible");
  expect(html).not.toContain("Disponibles ");
});

it("shows nothing about «no puedo» when nobody marked days", async () => {
  absences = [];
  const html = await render();
  expect(html).not.toContain("Marcaron «no puedo»");
});

it("offers «Pedir días» with this month and the next five, next month first", async () => {
  const html = await render();
  expect(count(html, "Pedir días")).toBe(1); // the button; the option is «Un mes entero»
  expect(html).toContain(`name="teamId" value="${T}"`);
  const months = [...html.matchAll(/<option value="(\d{4}-\d{2}-01)"/g)].map(
    (m) => m[1],
  );
  expect(months).toHaveLength(6);
  const [y, m] = argentinaDate().split("-").map(Number);
  expect(months[0]).toBe(
    new Date(Date.UTC(y, m - 1, 1)).toISOString().slice(0, 10),
  );
  expect(html).toMatch(new RegExp(`<option value="${months[1]}" selected`));
  // Positive wording: it asks which days they can serve.
  expect(html).toContain("Cada persona marca qué días puede servir.");
});

it("is not shown to someone who cannot ask this team", async () => {
  const none = {
    orgId: "o",
    client: {
      rpc: async () => ({ error: null, data: [] }),
      from: access.client.from,
    },
  };
  await expect(render(undefined, { access: none })).rejects.toThrow();
});

it("says how many people got the request", async () => {
  expect(await render(undefined, { ok: "dias-4" })).toContain(
    "Pedido enviado a 4 personas.",
  );
  expect(await render(undefined, { ok: "dias-1" })).toContain(
    "Pedido enviado a 1 persona.",
  );
  expect(await render(undefined, { ok: "dias-0" })).toContain(
    "No hay personas a quienes pedirles los días.",
  );
});

it("tells kindly when the same month was already asked today or the month is wrong", async () => {
  expect(await render(undefined, { error: "dias-repetido" })).toContain(
    "Ya les pediste los días de ese mes a este equipo.",
  );
  expect(await render(undefined, { error: "dias-mes" })).toContain(
    "Elegí el mes actual o uno de los próximos.",
  );
});

// The answer is read where the person tapped, not at the top of the page.
it("says the answer to «Pedir días» once, under its button", async () => {
  for (const [params, text, role] of [
    [{ ok: "dias-4" }, "Pedido enviado a 4 personas.", "status"],
    [
      { error: "dias-repetido" },
      "Ya les pediste los días de ese mes a este equipo.",
      "alert",
    ],
    [
      { error: "dias-permiso" },
      "No tenés permiso para consultar a este equipo.",
      "alert",
    ],
    [{ error: "dias-guardar" }, "No se guardó.", "alert"],
  ] as const) {
    const html = await render(undefined, params);
    expect(count(html, text)).toBe(1);
    const panel = html.slice(html.indexOf('id="pedir-dias"'));
    const inside = panel.slice(0, panel.indexOf("</section>"));
    expect(inside.indexOf(text)).toBeGreaterThan(inside.indexOf("<button"));
    expect(inside).toContain(`role="${role}"`);
  }
});

it("says the answer of «Días puntuales» once, under its button", async () => {
  for (const [params, text] of [
    [{ ok: "consultada" }, "Consulta enviada."],
    [{ error: "guardar" }, "No se guardó."],
    [{ error: "vacia" }, "Esa formación todavía no tiene personas."],
  ] as const) {
    const html = await render(undefined, params);
    expect(count(html, text)).toBe(1);
    const at = html.indexOf(text);
    expect(at).toBeGreaterThan(html.indexOf("Preguntar a todo el equipo"));
    expect(at).toBeLessThan(html.indexOf('id="pedir-dias"'));
  }
});
