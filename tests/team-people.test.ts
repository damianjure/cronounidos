import { expect, it } from "vitest";
import { splitName, teamPeople } from "@/lib/team-people";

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

const list = (over: Partial<Parameters<typeof teamPeople>[0]> = {}) =>
  teamPeople({
    members: [{ userId: "u1", personId: "p1", name: "Ana Demo" }],
    candidates: [{ userId: "u2", name: "Beto Demo" }],
    roster: [
      { id: "p1", name: "Ana Demo" },
      { id: "p3", name: "Caro Demo" },
      { id: "p4", name: "Dani Demo" },
    ],
    invited: new Set(["p4"]),
    withAccount: new Set(["p1"]),
    hasAccount: new Set(["p1"]),
    ...over,
  });

it("says for each person what can be done with them", () => {
  expect(list()).toEqual([
    { id: "u1", name: "Ana Demo", note: "Ya está en el equipo" },
    { id: "u2", name: "Beto Demo", note: "Tiene cuenta", action: "join" },
    {
      id: "p3",
      name: "Caro Demo",
      note: "En el equipo, sin cuenta",
      action: "invite",
    },
    { id: "p4", name: "Dani Demo", note: "Invitación pendiente" },
  ]);
});

it("lists once whoever is on the team list with an account outside the team", () => {
  // It comes as a candidate; the roster row would be a second one.
  const rows = list({
    candidates: [{ userId: "u3", name: "Caro Demo" }],
    withAccount: new Set(["p1", "p3"]),
  });
  expect(rows.filter((r) => r.name === "Caro Demo")).toEqual([
    { id: "u3", name: "Caro Demo", note: "Tiene cuenta", action: "join" },
  ]);
});

it("does not claim «sin cuenta» when the accounts could not be read", () => {
  const caro = list({ withAccount: new Set(), hasAccount: null }).find(
    (r) => r.id === "p3",
  );
  expect(caro).toMatchObject({ note: "En el equipo", action: "invite" });
});
