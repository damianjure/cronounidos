import { readFileSync } from "node:fs";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import { expect, it, vi } from "vitest";

// What the page hands to «Días puntuales», and what the pieces do with it.
const m = vi.hoisted(() => ({ props: null as Record<string, unknown> | null }));
vi.mock("server-only", () => ({}));
vi.mock("@/app/(interno)/disponibilidad/actions", () => ({
  resendAvailability: vi.fn(),
}));
vi.mock("@/components/team/request-days-action", () => ({
  requestTeamDays: vi.fn(),
}));
vi.mock("@/components/team/ask-days-form", () => ({
  AskDaysForm: (props: Record<string, unknown>) => {
    m.props = props;
    return null;
  },
}));
import { DayPicker } from "@/components/availability/day-picker";
import { TeamAvailability } from "@/components/team/team-availability";

const uid = (n: number) =>
  `70000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [TEAM, FORMATION, CARLA, HUGO, ME] = [1, 3, 4, 5, 6].map(uid);
const DAY = "2099-12-20";
const html = async (element: import("react").ReactNode) => {
  const { prelude } = await prerender(element);
  return new Response(prelude).text();
};

it("hands over who has a post with this team, without the sender", async () => {
  const tables: Record<string, unknown> = {
    profiles: { person_id: ME },
  };
  const from = (table: string) => {
    const c: Record<string, unknown> = {};
    for (const k of "select eq is in order gte not limit maybeSingle".split(
      " ",
    ))
      c[k] = () => c;
    c.then = (done: (v: unknown) => unknown) =>
      Promise.resolve({ data: tables[table] ?? [], error: null }).then(done);
    return c;
  };
  await html(
    await TeamAvailability({
      access: {
        orgId: "o",
        user: { id: "u" },
        client: {
          from,
          rpc: async (name: string) => ({
            error: null,
            data:
              name === "list_askable_teams"
                ? [{ teamId: TEAM, name: "Música" }]
                : name === "team_day_posts"
                  ? [CARLA, uid(10)].map((person_id) => ({
                      person_id,
                      date: DAY,
                      role_name: null,
                    }))
                  : name === "team_absences"
                    ? [
                        {
                          person_id: HUGO,
                          name: "Hugo",
                          starts_on: DAY,
                          ends_on: DAY,
                        },
                      ]
                    : [],
          }),
        },
      } as never,
      formations: [
        {
          id: FORMATION,
          name: "Banda",
          members: [CARLA, HUGO, ME].map((personId) => ({
            personId,
            name: personId.slice(-1),
            roleId: uid(30),
            roleName: "Voz",
          })),
        },
      ],
      titled: true,
    }),
  );
  expect(m.props?.ask).toEqual({
    members: {
      [FORMATION]: [
        { id: CARLA, name: "4", role: "Voz" },
        { id: HUGO, name: "5", role: "Voz" },
      ],
    },
    placed: { [DAY]: [CARLA, uid(10)] },
    settled: { [DAY]: [HUGO] },
  });
});

it("cannot be sent while there is nobody to ask", async () => {
  const picker = (blocked: boolean) =>
    html(
      createElement(DayPicker, {
        days: [DAY],
        today: "2099-01-01",
        label: "Preguntar",
        blocked,
      }),
    );
  expect(await picker(true)).toMatch(/<button[^>]* disabled=""/);
  expect(await picker(false)).not.toMatch(/<button[^>]* disabled=""/);
});

it("the stylesheet leaves only the chosen option's panel", () => {
  const css = readFileSync(
    "src/app/styles/17-songs-inbox-and-availability.css",
    "utf8",
  );
  expect(css).toMatch(
    /\.ask-card:has\(\[name="ask-kind"\]\[value="mes"\]:checked\) > \[data-kind="dias"\],\s*\.ask-card:not\(:has\(\[name="ask-kind"\]\[value="mes"\]:checked\)\) > \[data-kind="mes"\] \{ display: none; \}/,
  );
});
