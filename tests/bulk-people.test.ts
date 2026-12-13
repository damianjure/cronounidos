import { expect, it } from "vitest";
import { parsePeopleLines } from "@/lib/bulk-people";

it("splits each line and says who does not get in", () => {
  const rows = parsePeopleLines(
    "Carla Méndez\n\n  Martín\nBruno  Paz\ncarla mendez\nDiego de la Cruz",
    ["Bruno Paz"],
  );
  expect(rows.map((r) => [r.line, r.problem])).toEqual([
    ["Carla Méndez", null],
    ["Martín", "Falta el apellido"],
    ["Bruno Paz", "Ya está cargado"],
    ["carla mendez", "Repetido"],
    ["Diego de la Cruz", null],
  ]);
  expect(rows[4]).toMatchObject({
    firstName: "Diego",
    lastName: "de la Cruz",
  });
});
