import { describe, expect, it } from "vitest";
import type { AgendaBlock } from "@/lib/agenda/model";
import {
  companions,
  deskFunctions,
  deskTurn,
  readTurns,
} from "@/lib/service-desk";

const block = (
  start: string,
  minutes: number,
  team: string | null,
  people: [string, string][] = [],
  relevance: "mine" | null = null,
): AgendaBlock => ({
  id: start,
  name: start,
  start,
  durationSeconds: minutes * 60,
  relevance,
  people: [],
  sections: [],
  teams: team
    ? [
        {
          id: team,
          name: team,
          people: people.map(([id, name]) => ({ id, name, role: "" })),
        },
      ]
    : [],
});

describe("Mi servicio on a computer", () => {
  it("writes the functions in one line", () => {
    expect(
      deskFunctions([
        {
          key: "1",
          name: "Música",
          roles: [
            { name: "Guitarra", primary: true },
            { name: "Voz", primary: false },
          ],
        },
        { key: "2", name: "Sonido", roles: [] },
      ]),
    ).toBe("Música · Guitarra y Voz — Sonido");
  });
  it("gives the hours of the own activities and colours only those", () => {
    const turn = deskTurn(
      [
        block("10:00", 35, "Sonido"),
        block("10:35", 25, "Música", [], "mine"),
        block("11:00", 30, "Música"),
      ],
      [],
    );
    expect(turn.hours).toBe("10:35 a 11:00");
    expect(turn.strip.map((b) => b.teams)).toEqual([[], ["Música"], []]);
  });
  it("takes the team's activities for a post of the whole meeting", () => {
    const turn = deskTurn(
      [block("10:00", 30, "Sonido"), block("10:30", 30, "Música")],
      ["Música"],
    );
    expect(turn.hours).toBe("10:30 a 11:00");
  });
  it("gives the whole programme when nothing says which part", () => {
    const turn = deskTurn([block("23:30", 45, null)], ["Música"]);
    expect(turn.hours).toBe("23:30 a 00:15");
  });
  it("names who else serves in the own team, once, never the reader", () => {
    expect(
      companions(
        [
          block("10:00", 30, "Música", [
            ["me", "Yo"],
            ["a", "Ana Paz"],
          ]),
          block("10:30", 30, "Sonido", [["s", "Saul"]]),
        ],
        [
          { personId: "a", personName: "Ana Paz", teamName: "Música" },
          { personId: "b", personName: "Beto", teamName: "Música" },
          {
            personId: "c",
            personName: "Persona asignada",
            teamName: "Música",
          },
          {
            personId: "d",
            personName: "Caro",
            teamName: "Música",
            status: "unavailable",
          },
        ],
        ["Música"],
        "me",
      ),
    ).toEqual(["Ana Paz", "Beto"]);
  });
  it("tells a turn that could not be read from one that is not theirs", () => {
    const failed = { data: null, error: { message: "timeout" } };
    const refused = {
      data: null,
      error: { message: "Forbidden", code: "42501" },
    };
    expect(readTurns(failed)).toBe(null);
    expect(readTurns({ data: { odd: true }, error: null })).toBe(null);
    expect(readTurns(refused)).toEqual([]);
  });
});
