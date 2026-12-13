import { expect, it } from "vitest";
import { newRoles, suggestedRoles } from "@/lib/role-suggestions";

it("suggests only the roles a team does not have", () => {
  expect(
    suggestedRoles({ id: "t", areaKey: "music" }, [
      { team_id: "t", name: "bateria" },
    ]),
  ).toEqual(["Voz", "Guitarra", "Teclado", "Bajo"]);
  expect(suggestedRoles({ id: "t", areaKey: "program" }, [])).toEqual([]);
});

it("never creates a blank or repeated role", () => {
  expect(
    newRoles(
      [
        { teamId: "t", name: " Voz " },
        { teamId: "t", name: "voz" },
        { teamId: "t", name: "" },
        { teamId: "t", name: "Bajo" },
      ],
      [{ team_id: "t", name: "BAJO" }],
    ),
  ).toEqual([{ teamId: "t", name: "Voz" }]);
});
