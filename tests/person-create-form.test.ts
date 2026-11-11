import { describe, expect, it } from "vitest";
import {
  birthdayPartsFromDate,
  buildAccessPayload,
  describeAccess,
  parseBirthdayParts,
} from "@/lib/person-create-form";

describe("birthday form parts", () => {
  it("accepts an empty date and day plus month without year", () => {
    expect(parseBirthdayParts({})).toEqual({ ok: true, value: null });
    expect(parseBirthdayParts({ day: "5", month: "3", year: "" })).toEqual({
      ok: true,
      value: { day: "5", month: "3", year: null },
    });
  });
  it("rejects partial dates instead of dropping them", () => {
    for (const parts of [
      { month: "3", year: "1990" },
      { day: "5" },
      { year: "1990" },
      { month: "3" },
    ])
      expect(parseBirthdayParts(parts).ok).toBe(false);
  });
  it("splits a calendar value and can omit the year", () => {
    expect(birthdayPartsFromDate("1990-03-05", false)).toEqual({
      day: "5",
      month: "3",
      year: "1990",
    });
    expect(birthdayPartsFromDate("1990-03-05", true)).toEqual({
      day: "5",
      month: "3",
      year: "",
    });
    expect(birthdayPartsFromDate("", false)).toEqual({
      day: "",
      month: "",
      year: "",
    });
  });
});

describe("access payload", () => {
  const t1 = "t1";
  const t2 = "t2";
  it("keeps special role and levels for Admin, only for selected teams", () => {
    expect(
      buildAccessPayload({
        canAdmin: true,
        special: "consulta",
        levels: { t1: "responsible", t2: "collaborator", gone: "collaborator" },
        selectedTeamIds: [t1, t2],
      }),
    ).toEqual({
      special: "consulta",
      levels: [
        { teamId: t1, level: "responsible" },
        { teamId: t2, level: "collaborator" },
      ],
    });
  });
  it("sends nothing for a non-Admin, no special role and no Responsable", () => {
    expect(
      buildAccessPayload({
        canAdmin: false,
        special: "admin",
        levels: { t1: "responsible" },
        selectedTeamIds: [t1],
      }),
    ).toEqual({ special: "", levels: [] });
  });
  it("never produces editor or planner values", () => {
    const p = buildAccessPayload({
      canAdmin: true,
      special: "",
      levels: { t1: "collaborator" },
      selectedTeamIds: [t1],
    });
    expect(JSON.stringify(p)).not.toMatch(/edit|plan|leader|member/);
  });
  it("describes the access in words", () => {
    expect(
      describeAccess(
        { special: "admin", levels: [{ teamId: "t1", level: "collaborator" }] },
        { t1: "Sonido" },
      ),
    ).toBe("Administrador; Colabora en Sonido");
    expect(describeAccess({ special: "", levels: [] }, {})).toBe("Sin acceso");
  });
});
