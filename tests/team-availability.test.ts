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
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import { TeamAvailability } from "@/components/team/team-availability";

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

const render = async (from?: string) => {
  const { prelude } = await prerender(
    await TeamAvailability({
      access: access as never,
      formations: [],
      titled: true,
      from,
    }),
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
const count = (html: string, text: string) => html.split(text).length - 1;

it("asks once: one form, one button and the functions folded", async () => {
  const html = await render();
  expect(count(html, "Consultar a todo el equipo")).toBe(1);
  expect(count(html, "<form")).toBe(1);
  expect(html).toContain("<summary>Para qué función</summary>");
  expect(html).toContain('name="extra"');
  expect(html).toContain("¿Para qué reunión?");
  expect(html).toMatch(/class="day-pill"><input type="checkbox" name="dates"/);
  expect(html).toMatch(/role="group" aria-labelledby="[^"]+"/);
  expect(html).not.toContain('name="baseId"');
  expect(html).toContain(`desde=${B}`);
});

it("takes the dates and the action from the chosen habitual meeting", async () => {
  const html = await render(B);
  expect(count(html, "Consultar a todo el equipo")).toBe(1);
  expect(html).toContain(`name="baseId" value="${B}"`);
  expect(html).toContain("Jueves · 20:00");
  // The database refuses days outside the meeting's weekdays: no free day.
  expect(html).not.toContain('name="extra"');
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
