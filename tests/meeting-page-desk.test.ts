import { expect, it, vi } from "vitest";
import {
  activityLine,
  answerChip,
  answersByActivity,
  chooseActivity,
  songWithKey,
} from "../src/lib/agenda/activity-desk";
import { loadActivityExtras } from "../src/lib/agenda/activity-desk-load";
import type { AgendaBlock } from "../src/lib/agenda/model";

vi.mock("server-only", () => ({}));

const block = (id: string, over: Partial<AgendaBlock> = {}): AgendaBlock => ({
  id,
  name: `Actividad ${id}`,
  start: "10:00",
  end: "10:25",
  durationSeconds: 1500,
  people: [],
  teams: [],
  sections: [],
  ...over,
});
const day = [
  block("titulo", { header: true }),
  block("a"),
  block("b", { relevance: "mine" }),
  block("c", { relevance: "team" }),
];

it("on arrival the reader's first activity is chosen", () => {
  expect(chooseActivity(day, null)?.id).toBe("b");
});
it("the order is own, then the team's, then the first; the address wins", () => {
  const [title, first, own, team] = day;
  expect(chooseActivity([title, first, team, own], null)?.id).toBe("b");
  expect(chooseActivity([title, first, team], null)?.id).toBe("c");
  expect(chooseActivity([title, first], null)?.id).toBe("a");
  expect(chooseActivity([title, first, team, own], "a")?.id).toBe("a");
});
it("without an own activity the first one is chosen, never a section title", () => {
  expect(chooseActivity([day[0], day[1]], null)?.id).toBe("a");
  expect(chooseActivity([day[0]], null)).toBeUndefined();
});
it("the activity in the address wins over the own one", () => {
  expect(chooseActivity(day, "c")?.id).toBe("c");
});
it("an activity the filter folds, or that no longer exists, is not chosen", () => {
  expect(chooseActivity(day, "a", new Set(["a"]))?.id).toBe("b");
  expect(chooseActivity(day, "zzz")?.id).toBe("b");
});

it("the line of an activity says its hours, minutes, team and who leads it", () => {
  const b = block("a", {
    start: "10:35",
    end: "11:00",
    teams: [{ id: "m", name: "Música", people: [] }],
    people: [
      { id: "1", name: "Carla Ficticia", role: "Dirección musical" },
      { id: "2", name: "Marcos Ficticio", role: "Batería" },
    ],
  });
  expect(activityLine(b)).toBe(
    "10:35 a 11:00 · 25 min · Música, a cargo de Carla Ficticia y 1 más",
  );
});
it("with nobody to show, the line says nothing about who leads", () => {
  expect(activityLine(block("a"))).toBe("10:00 a 10:25 · 25 min");
});

it("a song shows the key only when the setlist read names it", () => {
  const keys = { "Camino abierto": "Sol" };
  expect(songWithKey("Camino abierto", keys)).toEqual({
    title: "Camino abierto",
    key: "Sol",
  });
  // The programme already writes the key after the title: said once.
  expect(songWithKey("Camino abierto (Re)", keys)).toEqual({
    title: "Camino abierto",
    key: "Sol",
  });
  expect(songWithKey("Casa sereno (La)", keys)).toEqual({
    title: "Casa sereno (La)",
  });
  expect(songWithKey("Casa sereno", {})).toEqual({ title: "Casa sereno" });
});

it("each answer is said with an icon and words", () => {
  expect(answerChip({ status: "confirmed" }).label).toBe("Confirmó");
  expect(answerChip({ status: "pending" }).label).toBe("Sin responder");
  expect(answerChip({ status: "unsure" }).label).toBe("Aún no sabe");
  expect(answerChip({ status: "unavailable" })).toEqual({
    tone: "bad",
    icon: "x",
    label: "No puede",
  });
  expect(answerChip({ status: "unavailable", leftTeam: true }).label).toBe(
    "Dejó el equipo",
  );
});

it("an answer goes to the activity its assignment is linked to", () => {
  const answers = answersByActivity(
    [
      { blockKey: "a", assignmentId: "1" },
      { blockKey: "b", assignmentId: "9" },
    ],
    [{ id: "1", personId: "p", status: "confirmed" }],
  );
  expect(answers).toEqual({ a: { p: { status: "confirmed" } } });
});

// Every other read answers empty; only the repertoire one changes.
function accessWhere(repertoireError: { code?: string; message: string }) {
  const rows = {
    meetings: { published_revision_id: "r", draft_revision_id: null },
    profiles: { person_id: "p" },
    meeting_blocks: [],
  };
  const query = (data: unknown) => {
    const read = { data, error: null };
    const chain: Record<string, unknown> = {
      then: (resolve: (value: unknown) => unknown) => resolve(read),
      maybeSingle: async () => read,
    };
    for (const step of ["select", "eq", "in"]) chain[step] = () => chain;
    return chain;
  };
  return {
    state: "approved",
    orgId: "o",
    user: { id: "u" },
    client: {
      from: (table: keyof typeof rows) => query(rows[table]),
      rpc: async (name: string) =>
        name === "get_repertoire"
          ? { data: null, error: repertoireError }
          : { data: null, error: { code: "42501", message: "Forbidden" } },
    },
  } as unknown as Parameters<typeof loadActivityExtras>[0];
}

it("keys that could not be read are said", async () => {
  const extras = await loadActivityExtras(
    accessWhere({ message: "connection lost" }),
    "m",
  );
  expect(extras?.keys).toBe("failed");
});
it("keys this reader may not read are left out without a word", async () => {
  const extras = await loadActivityExtras(
    accessWhere({ code: "42501", message: "Forbidden" }),
    "m",
  );
  expect(extras?.keys).toEqual({});
});
