import { expect, it } from "vitest";
import { addableTeams, addRows, splitName } from "@/lib/add-person";

it("splits what was typed into name and surname, with capitals", () => {
  expect(splitName("  lucía  prueba ")).toEqual({
    firstName: "Lucía",
    lastName: "Prueba",
  });
  expect(splitName("lucía")).toEqual({ firstName: "Lucía", lastName: "" });
  expect(splitName("ana de la prueba")).toEqual({
    firstName: "Ana",
    lastName: "de la Prueba",
  });
});

const someone = (over: Partial<Parameters<typeof addRows>[1][number]>) => ({
  person: "p",
  user: null,
  name: "Ana Demo",
  inTeam: false,
  account: false,
  role: false,
  self: false,
  invited: false,
  asked: false,
  ...over,
});
const people = [
  someone({ name: "Ana", inTeam: true, account: true, role: true }),
  someone({ name: "Beto", account: true, user: "u" }),
  someone({ name: "Caro", inTeam: true }),
  someone({ name: "Dani", inTeam: true, invited: true }),
  someone({ name: "Eva" }),
  someone({ name: "Fito", asked: true }),
];
const said = (team: Parameters<typeof addRows>[0], list = people) =>
  addRows(team, list).map((r) => `${r.name}:${r.note}:${r.action ?? "-"}`);

it("where this account adds directly: join, add to the list or invite", () => {
  expect(said({ mode: "direct", invite: true })).toEqual([
    "Ana:Ya está en el equipo:-",
    "Beto:Tiene cuenta:join",
    "Caro:En el equipo, sin cuenta:invite",
    "Dani:Invitación pendiente:-",
    "Eva:Sin cuenta:add",
    "Fito:Pedido pendiente:-",
  ]);
});
it("where somebody else confirms there is nothing direct: everyone is asked for", () => {
  expect(said({ mode: "ask", invite: false })).toEqual([
    "Ana:Ya está en el equipo:-",
    "Beto:Tiene cuenta:ask",
    "Caro:En el equipo, sin cuenta:ask",
    "Dani:Invitación pendiente:-",
    "Eva:Sin cuenta:ask",
    "Fito:Pedido pendiente:-",
  ]);
  expect(
    said({ mode: "ask", invite: false }, [
      someone({ name: "Yo", account: true, self: true }),
    ]),
  ).toEqual(["Yo:Tiene cuenta:-"]);
});
it("whoever may invite but not join an account of the list still has a way", () => {
  expect(
    said({ mode: "direct", invite: true }, [
      someone({ account: true, inTeam: true }),
    ]),
  ).toEqual(["Ana Demo:Tiene cuenta:invite"]);
});
it("«Manejar integrantes» edits the list without inviting nor giving access", () => {
  expect(
    said({ mode: "direct", invite: false }, [
      someone({ name: "Beto", account: true }),
      someone({ name: "Caro", inTeam: true }),
      someone({ name: "Gina", account: true, inTeam: true }),
    ]),
  ).toEqual([
    "Beto:Tiene cuenta:add",
    "Caro:En el equipo, sin cuenta:-",
    "Gina:Ya está en el equipo:-",
  ]);
});

it("reads the teams of the database and calls the program team Coordinación", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const team = {
    id,
    name: "Programa",
    areaKey: "program",
    mode: "direct",
    confirmer: null,
    create: "directory",
    invite: true,
  };
  expect(addableTeams([team])).toEqual([
    {
      id,
      name: "Coordinación",
      mode: "direct",
      confirmer: null,
      create: "directory",
      invite: true,
    },
  ]);
  // Unknown or failed: no team is offered.
  for (const bad of [null, false, [{ ...team, mode: "x" }]])
    expect(addableTeams(bad)).toEqual([]);
});
