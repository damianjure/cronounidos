import { describe, expect, it } from "vitest";
import {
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
      profileInput.parse({ firstName: " Ana ", lastName: "Pérez", phone: " " }),
    ).toEqual({ firstName: "Ana", lastName: "Pérez", phone: null });
  });
  it.each([
    { firstName: "", lastName: "Pérez", phone: "" },
    { firstName: "Ana", lastName: "", phone: "" },
    { firstName: "Ana", lastName: "Pérez", phone: "abc" },
    { firstName: "Ana", lastName: "Pérez", phone: "123" },
    { firstName: "x".repeat(61), lastName: "Pérez", phone: "" },
  ])("rejects %j", (input) =>
    expect(profileInput.safeParse(input).success).toBe(false),
  );
  it("accepts the usual phone punctuation", () => {
    expect(
      profileInput.parse({
        firstName: "Ana",
        lastName: "Pérez",
        phone: "+54 (11) 5555-0100",
      }).phone,
    ).toBe("+54 (11) 5555-0100");
  });
});

describe("profilePrefill", () => {
  it("Google with name and surname: only the phone is missing, and it goes first", () => {
    const p = profilePrefill(
      {
        display_name: "Ana Pérez",
        first_name: "Ana",
        last_name: "Pérez",
        profile_completed_at: null,
      },
      "google",
    );
    expect(p.order).toEqual(["phone", "firstName", "lastName"]);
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
  it("email account with the placeholder name asks for everything, name first", () => {
    const p = profilePrefill(
      { display_name: "Nueva cuenta", profile_completed_at: null },
      "email",
    );
    expect(p.order).toEqual(["firstName", "lastName", "phone"]);
    expect(p.values).toEqual({ firstName: "", lastName: "", phone: "" });
    expect(p.fromProvider).toEqual([]);
  });
  it("a surname the provider did not give is listed before the name it did", () => {
    const p = profilePrefill(
      { display_name: "Ana", first_name: "Ana", profile_completed_at: null },
      "google",
    );
    expect(p.order).toEqual(["lastName", "phone", "firstName"]);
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
