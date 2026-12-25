import { describe, expect, it } from "vitest";
import {
  birthdayLabel,
  profileCompletion,
  profileInput,
  profilePrefill,
  splitName,
} from "@/lib/profile";

describe("splitName", () => {
  it.each([
    ["Ana Pérez", "Ana", "Pérez"],
    ["Ana María Pérez", "Ana María", "Pérez"],
    ["Ana", "Ana", ""],
    ["  ", "", ""],
    ["Nueva cuenta", "", ""],
    [null, "", ""],
  ])("%s", (input, first, last) =>
    expect(splitName(input)).toEqual({ first, last }),
  );
});

describe("profileInput", () => {
  it("trims and turns an empty phone into null", () => {
    expect(
      profileInput.parse({
        firstName: " Ana ",
        lastName: "Pérez",
        phone: " ",
        birthDate: "",
      }),
    ).toEqual({
      firstName: "Ana",
      lastName: "Pérez",
      phone: null,
      birthDate: null,
    });
  });
  it.each([
    { firstName: "", lastName: "Pérez", phone: "", birthDate: "" },
    { firstName: "Ana", lastName: "", phone: "", birthDate: "" },
    { firstName: "Ana", lastName: "Pérez", phone: "abc", birthDate: "" },
    { firstName: "Ana", lastName: "Pérez", phone: "123", birthDate: "" },
    { firstName: "x".repeat(61), lastName: "Pérez", phone: "", birthDate: "" },
  ])("rejects %j", (input) =>
    expect(profileInput.safeParse(input).success).toBe(false),
  );
  it("accepts an empty or valid birthday and rejects invalid ones", () => {
    const base = { firstName: "Ana", lastName: "Pérez", phone: "" };
    expect(profileInput.parse({ ...base, birthDate: "" }).birthDate).toBeNull();
    expect(
      profileInput.parse({ ...base, birthDate: "1990-03-14" }).birthDate,
    ).toBe("1990-03-14");
    for (const birthDate of [
      "1990-02-31",
      "1899-12-31",
      "2999-01-01",
      "14/03/1990",
      "hoy",
    ])
      expect(profileInput.safeParse({ ...base, birthDate }).success).toBe(
        false,
      );
  });
  it("accepts the usual phone punctuation", () => {
    expect(
      profileInput.parse({
        firstName: "Ana",
        lastName: "Pérez",
        phone: "+54 (11) 5555-0100",
        birthDate: "",
      }).phone,
    ).toBe("+54 (11) 5555-0100");
  });
});

describe("profilePrefill", () => {
  it("Google keeps required fields before optional details", () => {
    const p = profilePrefill(
      {
        display_name: "Ana Pérez",
        first_name: "Ana",
        last_name: "Pérez",
        profile_completed_at: null,
      },
      "google",
    );
    expect(p.order).toEqual(["firstName", "lastName", "phone", "birthDate"]);
    expect(p.fromProvider).toEqual(["firstName", "lastName"]);
    expect(p.values).toMatchObject({ firstName: "Ana", lastName: "Pérez" });
  });
  it("Google with only a full name guesses the split but does not claim it came from Google", () => {
    const p = profilePrefill(
      { display_name: "Ana María Pérez", profile_completed_at: null },
      "google",
    );
    expect(p.values).toMatchObject({
      firstName: "Ana María",
      lastName: "Pérez",
    });
    expect(p.fromProvider).toEqual([]);
  });
  it("offers the record's name without saying it came from Google", () => {
    const p = profilePrefill(
      { display_name: "Otra Cuenta", profile_completed_at: null },
      "google",
      { first_name: "Juan", last_name: "Ficticio" },
    );
    expect(p.values).toMatchObject({
      firstName: "Juan",
      lastName: "Ficticio",
    });
    expect(p.fromProvider).toEqual([]);
  });
  it("keeps the account's own name over the record's", () => {
    const p = profilePrefill(
      { first_name: "Juana", last_name: "Real", profile_completed_at: null },
      "email",
      { first_name: "Juan", last_name: "Ficticio" },
    );
    expect(p.values).toMatchObject({ firstName: "Juana", lastName: "Real" });
  });
  it("email account with the placeholder name asks for everything, name first", () => {
    const p = profilePrefill(
      { display_name: "Nueva cuenta", profile_completed_at: null },
      "email",
    );
    expect(p.order).toEqual(["firstName", "lastName", "phone", "birthDate"]);
    expect(p.values).toEqual({
      firstName: "",
      lastName: "",
      phone: "",
      birthDate: "",
    });
    expect(p.fromProvider).toEqual([]);
  });
  it("required field order is stable when the provider omitted the surname", () => {
    const p = profilePrefill(
      { display_name: "Ana", first_name: "Ana", profile_completed_at: null },
      "google",
    );
    expect(p.order).toEqual(["firstName", "lastName", "phone", "birthDate"]);
  });
  it("after saving, the Google note disappears", () => {
    const p = profilePrefill(
      {
        display_name: "Ana Pérez",
        first_name: "Ana",
        last_name: "Pérez",
        profile_completed_at: "2026-11-03T12:00:00Z",
      },
      "google",
    );
    expect(p.fromProvider).toEqual([]);
  });
  it("no row: empty form", () => {
    expect(profilePrefill(null, undefined).values.firstName).toBe("");
  });
});

describe("profileCompletion", () => {
  it("is unknown when the column or the row is missing, so nobody is blocked", () => {
    expect(profileCompletion(null)).toBeNull();
    expect(profileCompletion({ display_name: "Ana" })).toBeNull();
  });
  it("distinguishes completed from pending", () => {
    expect(profileCompletion({ profile_completed_at: null })).toBe(false);
    expect(
      profileCompletion({ profile_completed_at: "2026-11-03T12:00:00Z" }),
    ).toBe(true);
  });
});

describe("birthdayLabel", () => {
  it("formats without shifting the day", () => {
    expect(birthdayLabel("1990-03-14")).toBe("14 de marzo de 1990");
    expect(birthdayLabel("2000-01-01")).toBe("1 de enero de 2000");
  });
  it("returns the raw value when it cannot be read", () => {
    expect(birthdayLabel("nope")).toBe("nope");
  });
});
