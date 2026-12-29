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
  const sheet = {
    own: false,
    note: "n",
    birthday: { day: 5, month: 3, year: null },
    accountBirthday: null,
    invitation: { account: false, request: null, link: null },
  };
  const read = (answer: unknown) =>
    readPersonPrivate(
      { rpc: async () => answer } as never,
      "org",
      "00000000-0000-4000-8000-000000000001",
    );
  it("keeps apart «failed», «not for you» and «nothing loaded»", async () => {
    expect(await read({ data: null, error: { code: "42501" } })).toEqual({
      state: "failed",
    });
    expect(await read({ data: null, error: null })).toEqual({
      state: "hidden",
    });
    expect(
      await read({
        data: { ...sheet, note: null, birthday: null },
        error: null,
      }),
    ).toMatchObject({ state: "ready", data: { note: null, birthday: null } });
  });
  it("an answer it does not understand, or a thrown read, is a failure", async () => {
    expect((await read({ data: false, error: null })).state).toBe("failed");
    expect((await read({ data: { note: "n" }, error: null })).state).toBe(
      "failed",
    );
    const thrown = await readPersonPrivate(
      {
        rpc: async () => {
          throw new Error("network");
        },
      } as never,
      "org",
      "p",
    );
    expect(thrown.state).toBe("failed");
  });
  it("one birthday: the account's wins, the ficha's stands in without it", async () => {
    expect(await read({ data: sheet, error: null })).toMatchObject({
      data: {
        birthday: { day: 5, month: 3, year: null },
        birthdayFromAccount: false,
      },
    });
    expect(
      await read({
        data: {
          ...sheet,
          accountBirthday: { day: 1, month: 12, year: 1990 },
        },
        error: null,
      }),
    ).toMatchObject({
      data: {
        birthday: { day: 1, month: 12, year: 1990 },
        birthdayFromAccount: true,
      },
    });
    // Without the year (not Admin, not the person) it is still the account's.
    expect(
      await read({
        data: { ...sheet, accountBirthday: { day: 1, month: 12, year: null } },
        error: null,
      }),
    ).toMatchObject({
      data: {
        birthday: { day: 1, month: 12, year: null },
        birthdayFromAccount: true,
      },
    });
  });
  it("never hands over a note about the viewer", async () => {
    expect(
      await read({ data: { ...sheet, own: true }, error: null }),
    ).toMatchObject({ data: { own: true, note: null } });
  });
});

describe("noteInput line breaks", () => {
  it("counts and stores what the person typed, not the \\r\\n of the form", () => {
    expect(noteInput.parse("a\r\nb")).toBe("a\nb");
    expect(noteInput.safeParse(`${"x\r\n".repeat(139)}xx`).success).toBe(true);
  });
});
