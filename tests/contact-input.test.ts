import { describe, expect, it } from "vitest";
import { contactInput } from "@/lib/contact-input";
const personId = "00000000-0000-4000-8000-000000000801";
describe("directory contact validation", () => {
  it("accepts optional contacts without inventing an account", () => {
    expect(contactInput.parse({ personId, email: "  ", phone: "" })).toEqual({
      personId,
      email: null,
      phone: null,
    });
  });
  it("trims addresses and preserves international display formatting", () => {
    expect(
      contactInput.parse({
        personId,
        email: " demo@example.invalid ",
        phone: " +54 (11) 5555-0100 ",
      }),
    ).toEqual({
      personId,
      email: "demo@example.invalid",
      phone: "+54 (11) 5555-0100",
    });
  });
  it.each(["hola", "a@b", "a\nb@example.invalid"])(
    "rejects invalid email %s",
    (email) => {
      expect(
        contactInput.safeParse({ personId, email, phone: "" }).success,
      ).toBe(false);
    },
  );
  it.each([
    "123",
    "javascript:alert(1)",
    "1234567890123456",
    "+54 ext 1",
    ".......",
  ])("rejects invalid phone %s", (phone) => {
    expect(contactInput.safeParse({ personId, email: "", phone }).success).toBe(
      false,
    );
  });
});
