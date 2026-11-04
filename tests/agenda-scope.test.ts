import { describe, expect, it } from "vitest";
import {
  agendaRelevance,
  scopeAgenda,
  type AgendaBlock,
} from "../src/lib/agenda/model";

const viewer = { personId: "ana", teamIds: ["media", "alabanza"] };

describe("relevancia de una actividad para quien consulta", () => {
  it("«Mío» gana sobre el equipo, aunque coincidan", () => {
    expect(agendaRelevance({ mine: true, teamIds: ["media"] }, viewer)).toBe(
      "mine",
    );
  });
  it("«Mi equipo» es una actividad con alguno de mis equipos", () => {
    expect(
      agendaRelevance({ mine: false, teamIds: ["x", "alabanza"] }, viewer),
    ).toBe("team");
  });
  it("lo ajeno no es relevante", () => {
    expect(
      agendaRelevance({ mine: false, teamIds: ["sonido"] }, viewer),
    ).toBeNull();
    expect(agendaRelevance({ mine: false, teamIds: [] }, viewer)).toBeNull();
  });
  it("sin hechos para esa actividad no es relevante", () => {
    expect(agendaRelevance(undefined, viewer)).toBeNull();
  });
});

const block = (
  id: string,
  relevance?: "mine" | "team" | null,
): AgendaBlock => ({
  id,
  name: id,
  start: "10:00",
  durationSeconds: 60,
  people: [],
  teams: [],
  sections: [],
  relevance,
});

describe("filtro Todo / Mío / Mi equipo", () => {
  const blocks = [
    block("a", "mine"),
    block("b", null),
    block("c", "team"),
    block("d", "mine"),
  ];
  it("Todo muestra todo en orden y no oculta nada", () => {
    expect(scopeAgenda(blocks, "all")).toEqual({ visible: blocks, hidden: 0 });
  });
  it("Mío muestra solo lo propio y cuenta lo oculto", () => {
    const r = scopeAgenda(blocks, "mine");
    expect(r.visible.map((b) => b.id)).toEqual(["a", "d"]);
    expect(r.hidden).toBe(2);
  });
  it("Mi equipo incluye lo propio y lo del equipo, conservando el orden", () => {
    const r = scopeAgenda(blocks, "team");
    expect(r.visible.map((b) => b.id)).toEqual(["a", "c", "d"]);
    expect(r.hidden).toBe(1);
  });
});
