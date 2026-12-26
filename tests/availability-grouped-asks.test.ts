import { prerender } from "react-dom/static";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/app/(interno)/disponibilidad/actions", () => ({
  requestAvailability: vi.fn(),
  requestAvailabilityFromBase: vi.fn(),
  resendAvailability: vi.fn(),
  respondAvailability: vi.fn(),
}));
vi.mock("@/app/(interno)/mi-area/equipo/actions", () => ({
  consultFormation: vi.fn(),
}));
vi.mock("@/lib/availability/asks", () => ({ loadMeetingAsks: async () => [] }));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import { createElement } from "react";
import { AvailabilityAsks } from "@/components/inicio/availability-asks";
import { AvailabilityRow } from "@/components/respuestas/availability-row";
import { TeamAvailability } from "@/components/team/team-availability";
import { pendingByTeam } from "@/lib/availability/requests";
import { bandejaList } from "@/lib/bandeja";
import { bandejaRow } from "@/lib/home-groups";

const uid = (n: number) =>
  `50000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const T = uid(1);
const text = async (element: import("react").ReactNode) => {
  const { prelude } = await prerender(element);
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
const ask = (date: string, over = {}) => ({
  team_id: T,
  team_name: "Música",
  date,
  answer: "pending" as const,
  auto_absence: false,
  responded_at: null,
  role_name: null,
  ...over,
});
const THREE = [ask("2099-01-10"), ask("2099-01-17"), ask("2099-01-24")];

describe("one question per team, with a row per day", () => {
  it("groups the pending days of a team and leaves out the answered ones", () => {
    const groups = pendingByTeam([
      ...THREE,
      ask("2099-01-31", { answer: "can" }),
      ask("2099-02-07", { auto_absence: true }),
      ask("2099-01-10", { team_id: uid(2), team_name: "Sonido" }),
    ]);
    expect(groups.map((g) => [g.team_name, g.days.length])).toEqual([
      ["Música", 3],
      ["Sonido", 1],
    ]);
    expect(groups[0].days.map((d) => d.date)).toEqual([
      "2099-01-10",
      "2099-01-17",
      "2099-01-24",
    ]);
  });

  it("the Bandeja number counts a team's days as one thing", () => {
    const [group] = pendingByTeam(THREE);
    const availability = [group];
    const list = bandejaList({ availability });
    expect(list).toHaveLength(1);
  });

  it("Inicio shows one card for the team with each day answerable", async () => {
    const html = await text(
      createElement(AvailabilityAsks, { groups: pendingByTeam(THREE) }),
    );
    expect(html.match(/Música te pregunta/g)).toHaveLength(1);
    expect(html.match(/¿Podés el/g)).toHaveLength(3);
    expect(html.match(/name="date"/g)).toHaveLength(3);
    expect(html).toContain('name="volver" value="inicio"');
  });

  it("the Bandeja shows the same single card", async () => {
    const [group] = pendingByTeam(THREE);
    const html = await text(
      createElement(AvailabilityRow, {
        request: { ...group.days[0], days: group.days },
      }),
    );
    expect(html.match(/Música te pregunta/g)).toHaveLength(1);
    expect(html.match(/name="date"/g)).toHaveLength(3);
    expect(html.match(/>Puedo</g)).toHaveLength(3);
    expect(html.match(/>No puedo</g)).toHaveLength(3);
  });

  it("a single day is a team card with one row", async () => {
    const html = await text(
      createElement(AvailabilityRow, { request: ask("2099-01-10") }),
    );
    expect(html).toContain("Música te pregunta");
    expect(html.match(/name="date"/g)).toHaveLength(1);
  });
});

describe("Inicio does not count what it already shows", () => {
  it("the row under the card counts only the rest", () => {
    expect(bandejaRow(5, 2)?.label).toBe("3 cosas más esperan tu respuesta");
    expect(bandejaRow(2, 2)).toBeNull();
    expect(bandejaRow(3, 0)?.label).toBe("3 cosas esperan tu respuesta");
  });
});

type Row = {
  person_id: string;
  name: string;
  date: string;
  answer: "can" | "cannot" | "pending";
  auto_absence: boolean;
  assigned: boolean;
  meeting_id: string | null;
  role_name: string | null;
  has_account?: boolean;
};
const row = (n: number, over: Partial<Row> = {}): Row => ({
  person_id: uid(100 + n),
  name: `Persona ${n}`,
  date: "2099-01-10",
  answer: "pending",
  auto_absence: false,
  assigned: false,
  meeting_id: null,
  role_name: null,
  has_account: true,
  ...over,
});
const screen = async (board: Row[], ok?: string) =>
  text(
    await TeamAvailability({
      access: {
        orgId: "o",
        client: {
          rpc: async (name: string) => ({
            error: null,
            data:
              name === "list_askable_teams"
                ? [{ teamId: T, name: "Música" }]
                : name === "team_availability"
                  ? board
                  : [],
          }),
          from: () => {
            const c: Record<string, unknown> = {};
            c.select =
              c.eq =
              c.is =
              c.order =
              c.gte =
              c.not =
              c.limit =
                () => c;
            c.then = (done: (v: unknown) => unknown) =>
              Promise.resolve({ data: [], error: null }).then(done);
            return c;
          },
        },
      } as never,
      formations: [],
      titled: true,
      ok,
    }),
  );

describe("the leader's view separates who can answer from who has no account", () => {
  const board = [
    row(1),
    row(2),
    row(3, { has_account: false }),
    row(4, { has_account: false }),
    row(5, { has_account: false }),
  ];

  it("«Faltan responder» names only people with an account", async () => {
    const html = await screen(board);
    expect(html).toContain("Faltan responder: Persona 1, Persona 2");
    expect(html).not.toContain(
      "Faltan responder: Persona 1, Persona 2, Persona 3",
    );
    expect(html).toContain("Sin cuenta, cargá vos sus días:");
    expect(html).not.toContain("Responder por otras personas");
    for (const n of [103, 104, 105])
      expect(html).toContain(`href="/disponibilidad?persona=${uid(n)}"`);
    expect(html).not.toContain(`persona=${uid(101)}`);
  });

  // The reminder is a row (text and button): a list inside it was squeezed to
  // one letter per line at 360 px.
  it("the people without an account are listed outside the reminder row", async () => {
    const html = await screen(board);
    const from = html.indexOf("availability-reminder");
    const row = html.slice(from, html.indexOf("</form>", from));
    expect(row).toContain("Recordarles");
    expect(row).not.toContain("Sin cuenta");
    expect(row).not.toContain("/disponibilidad?persona=");
  });

  it("with no account to remind it offers no «Recordarles»", async () => {
    const html = await screen([row(3, { has_account: false })]);
    expect(html).not.toContain("Recordarles");
    expect(html.match(/href="\/disponibilidad\?persona=/g)).toHaveLength(1);
  });

  it("the reminder says how many people it reached", async () => {
    expect(await screen(board, "reenviada-2")).toContain(
      "Recordatorio enviado a 2 personas.",
    );
    expect(await screen(board, "reenviada-1")).toContain(
      "Recordatorio enviado a 1 persona.",
    );
  });
});
