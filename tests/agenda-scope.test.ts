import { describe, expect, it } from "vitest";
import {
  agendaRelevance,
  scopeAgenda,
  type AgendaBlock,
} from "../src/lib/agenda/model";

const viewer = { personId: "ana", teamIds: ["media", "alabanza"] };
const link = (
  personId: string,
  teamId: string | null,
  over: { status?: string; replaced?: boolean } = {},
) => ({
  personId,
  teamId,
  status: over.status ?? "pending",
  replaced: over.replaced ?? false,
});

describe("relevancia de una actividad para quien consulta", () => {
  it("«Mío» es una asignación vigente propia, aunque esté pendiente o confirmada", () => {
    for (const status of ["pending", "confirmed"])
      expect(
        agendaRelevance(
          { links: [link("ana", "media", { status })], blockTeamId: null, subPeopleIds: [] },
          viewer,
        ),
      ).toBe("mine");
  });
  it("no cuenta como propia una asignación rechazada ni una reemplazada", () => {
    expect(
      agendaRelevance(
        { links: [link("ana", null, { status: "unavailable" })], blockTeamId: null, subPeopleIds: [] },
        { personId: "ana", teamIds: [] },
      ),
    ).toBeNull();
    expect(
      agendaRelevance(
        { links: [link("ana", null, { replaced: true })], blockTeamId: null, subPeopleIds: [] },
        { personId: "ana", teamIds: [] },
      ),
    ).toBeNull();
  });
  it("una actividad paralela a mi nombre también es mía", () => {
    expect(
      agendaRelevance({ links: [], blockTeamId: null, subPeopleIds: ["ana"] }, viewer),
    ).toBe("mine");
  });
  it("«Mi equipo» es una actividad de un equipo al que pertenezco, por el equipo del bloque o de una asignación ajena", () => {
    expect(
      agendaRelevance({ links: [], blockTeamId: "alabanza", subPeopleIds: [] }, viewer),
    ).toBe("team");
    expect(
      agendaRelevance(
        { links: [link("beto", "media")], blockTeamId: null, subPeopleIds: [] },
        viewer,
      ),
    ).toBe("team");
  });
  it("lo propio gana sobre el equipo y lo ajeno no es relevante", () => {
    expect(
      agendaRelevance(
        { links: [link("ana", "media"), link("beto", "media")], blockTeamId: "media", subPeopleIds: [] },
        viewer,
      ),
    ).toBe("mine");
    expect(
      agendaRelevance(
        { links: [link("beto", "sonido")], blockTeamId: "sonido", subPeopleIds: [] },
        viewer,
      ),
    ).toBeNull();
  });
  it("sin persona vinculada no hay nada propio, pero sí equipo si los hubiera", () => {
    expect(
      agendaRelevance(
        { links: [link("ana", null)], blockTeamId: null, subPeopleIds: ["ana"] },
        { personId: null, teamIds: [] },
      ),
    ).toBeNull();
  });
});

const block = (id: string, relevance?: "mine" | "team" | null): AgendaBlock => ({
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
  const blocks = [block("a", "mine"), block("b", null), block("c", "team"), block("d", "mine")];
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
