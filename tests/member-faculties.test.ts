import { describe, expect, it } from "vitest";
import {
  facultiesFor,
  facultyChanges,
  facultyLabel,
} from "../src/lib/member-faculties";

describe("member faculties (S4)", () => {
  it("names the three individual faculties; the live control only in Programa", () => {
    expect(facultiesFor(false).map((f) => f.key)).toEqual([
      "assign",
      "confirm",
      "edit_roles",
    ]);
    expect(facultiesFor(true).map((f) => f.key)).toEqual([
      "assign",
      "confirm",
      "edit_roles",
      "operate_live",
    ]);
    expect(facultyLabel("confirm")).toBe("Puede confirmar a otros");
  });

  it("turns the checked boxes into one on/off per faculty of that team", () => {
    expect(facultyChanges(["assign", "edit_roles"], false)).toEqual([
      { faculty: "assign", enabled: true },
      { faculty: "confirm", enabled: false },
      { faculty: "edit_roles", enabled: true },
    ]);
  });

  it("ignores a live control forged outside Programa and unknown values", () => {
    expect(facultyChanges(["operate_live", "admin"], false)).toEqual([
      { faculty: "assign", enabled: false },
      { faculty: "confirm", enabled: false },
      { faculty: "edit_roles", enabled: false },
    ]);
    expect(
      facultyChanges(["operate_live"], true).find(
        (c) => c.faculty === "operate_live",
      )?.enabled,
    ).toBe(true);
  });
});
