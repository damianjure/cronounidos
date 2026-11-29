import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { accountTeamsSummary } from "../src/lib/account-teams";
import { fetchMyTeamNames } from "../src/app/cuenta/my-teams";

// F1-24: «Mis equipos» said «Todavía no estás en ningún equipo» while the team
// list marked «Música · ya participás». The function list (my_team_functions)
// only has teams where the person has a role; a membership without a role
// still counts as taking part.
it("says nothing is missing when there is an active membership", () => {
  expect(accountTeamsSummary({ withFunction: [], member: ["Música"] })).toEqual(
    { none: false, withoutFunction: ["Música"] },
  );
});

it("says «ningún equipo» only when there is neither a function nor a membership", () => {
  expect(accountTeamsSummary({ withFunction: [], member: [] })).toEqual({
    none: true,
    withoutFunction: [],
  });
});

it("lists only the memberships that have no function row, in order and once", () => {
  expect(
    accountTeamsSummary({
      withFunction: ["Sonido"],
      member: ["Música", "Sonido", "Música", "Alabanza"],
    }),
  ).toEqual({ none: false, withoutFunction: ["Alabanza", "Música"] });
});

// The query lives in its own function and reads only the person's own rows.
it("reads the team names of one person's memberships", async () => {
  const calls: string[] = [];
  const client = {
    from: (table: string) => ({
      select: (cols: string) => {
        calls.push(`${table}:${cols}`);
        return table === "team_memberships"
          ? {
              eq: (col: string, v: string) => {
                calls.push(`eq:${col}=${v}`);
                return Promise.resolve({
                  data: [{ team_id: "t1" }, { team_id: "t2" }],
                  error: null,
                });
              },
            }
          : {
              in: () => ({
                eq: (col: string, v: boolean) => {
                  calls.push(`eq:${col}=${v}`);
                  return Promise.resolve({
                    data: [
                      { id: "t1", name: "Música" },
                      { id: "t2", name: "Sonido" },
                    ],
                    error: null,
                  });
                },
              }),
            };
      },
    }),
  };
  await expect(fetchMyTeamNames(client as never, "p1")).resolves.toEqual([
    "Música",
    "Sonido",
  ]);
  expect(calls).toContain("eq:person_id=p1");
  // Archived teams are not listed on the account.
  expect(calls).toContain("eq:active=true");
});

it("degrades to an empty list when the read fails or there is no person", async () => {
  const failing = {
    from: () => ({
      select: () => ({
        eq: () => Promise.resolve({ data: null, error: { message: "x" } }),
      }),
    }),
  };
  await expect(fetchMyTeamNames(failing as never, "p1")).resolves.toEqual([]);
  await expect(fetchMyTeamNames(failing as never, null)).resolves.toEqual([]);
});

it("the page no longer claims «ningún equipo» unconditionally", () => {
  const page = readFileSync("src/app/cuenta/page.tsx", "utf8");
  expect(page).toMatch(/accountTeamsSummary/);
  expect(page).toMatch(
    /summary\.none[\s\S]{0,120}Todavía no estás en ningún equipo/,
  );
});
