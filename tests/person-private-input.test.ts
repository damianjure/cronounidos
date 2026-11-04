import { describe, expect, it } from "vitest";
import {
  birthdayInput,
  formatBirthday,
  noteInput,
  readPersonPrivate,
} from "@/lib/person-private";
import { personCreateInput } from "@/lib/person-create-input";

const id = "00000000-0000-4000-8000-000000000001";
const base = {
  requestId: id,
  firstName: "Ana",
  lastName: "Demo",
  active: true,
  email: "",
  phone: "",
  teams: [],
  access: null,
};

describe("birthday input", () => {
  it("accepts day and month with an optional year", () => {
    expect(birthdayInput.parse({ day: 15, month: 3 })).toEqual({
      day: 15,
      month: 3,
      year: null,
    });
    expect(
      birthdayInput.parse({ day: "29", month: "2", year: "2000" }),
    ).toEqual({ day: 29, month: 2, year: 2000 });
  });
  it("rejects impossible dates", () => {
    for (const v of [
      { day: 31, month: 2 },
      { day: 30, month: 2, year: 2000 },
      { day: 29, month: 2, year: 2001 },
      { day: 31, month: 4 },
      { day: 1, month: 13 },
      { day: 0, month: 1 },
      { day: 1, month: 1, year: 1800 },
      { day: 1.5, month: 1 },
    ])
      expect(birthdayInput.safeParse(v).success, JSON.stringify(v)).toBe(false);
  });
  it("formats dd/mm/aaaa, omitting an unknown year", () => {
    expect(formatBirthday({ day: 5, month: 3, year: 1990 })).toBe("05/03/1990");
    expect(formatBirthday({ day: 5, month: 3, year: null })).toBe("05/03");
  });
});

describe("note input", () => {
  it("trims, turns empty into null and caps at 280", () => {
    expect(noteInput.parse("  hola  ")).toBe("hola");
    expect(noteInput.parse("   ")).toBeNull();
    expect(noteInput.safeParse("x".repeat(280)).success).toBe(true);
    expect(noteInput.safeParse("x".repeat(281)).success).toBe(false);
    expect(noteInput.safeParse(`  ${"x".repeat(281)}`).success).toBe(false);
  });
});

describe("person create input carries birthday and note", () => {
  it("defaults both to null and keeps existing parsing", () => {
    expect(personCreateInput.parse(base)).toMatchObject({
      firstName: "Ana",
      birthday: null,
      note: null,
    });
  });
  it("parses both and rejects bad values", () => {
    expect(
      personCreateInput.parse({
        ...base,
        birthday: { day: 2, month: 7 },
        note: " ok ",
      }),
    ).toMatchObject({ birthday: { day: 2, month: 7, year: null }, note: "ok" });
    expect(
      personCreateInput.safeParse({ ...base, birthday: { day: 31, month: 2 } })
        .success,
    ).toBe(false);
    expect(
      personCreateInput.safeParse({ ...base, note: "x".repeat(281) }).success,
    ).toBe(false);
  });
});

describe("readPersonPrivate", () => {
  const client = (rows: Record<string, unknown[]>, error?: string) =>
    ({
      from: (table: string) => ({
        select: () => ({
          eq: async () => ({
            data: error ? null : rows[table],
            error: error ? { code: error } : null,
          }),
        }),
      }),
    }) as never;
  it("maps what RLS returned by person and never invents missing data", async () => {
    const out = await readPersonPrivate(
      client({
        person_birthdays: [{ person_id: "p1", day: 5, month: 3, year: null }],
        person_notes: [
          { person_id: "p1", note: "n" },
          { person_id: "p2", note: "m" },
        ],
      }),
      "org",
    );
    expect(out.get("p1")).toEqual({
      birthday: { day: 5, month: 3, year: null },
      note: "n",
    });
    expect(out.get("p2")).toEqual({ birthday: null, note: "m" });
    expect(out.get("p3")).toBeUndefined();
  });
  it("fails closed: an error yields an empty map", async () => {
    const out = await readPersonPrivate(client({}, "42501"), "org");
    expect(out.size).toBe(0);
  });
});
