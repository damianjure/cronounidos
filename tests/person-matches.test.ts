import { expect, it } from "vitest";
import { findPersonMatches } from "../src/lib/person-matches";

const people = [
  { id: "a", name: "Ana Ficticia", email: "Ana@Ejemplo.test" },
  { id: "b", name: "Álex Ejemplo", email: null },
  { id: "c", name: "Luz Ficticia", email: "luz@ejemplo.test" },
];
it("matches by email, ignoring case and spaces", () => {
  expect(
    findPersonMatches(people, {
      firstName: "Otra",
      lastName: "Persona",
      email: "  ana@ejemplo.TEST ",
    }).map((m) => [m.id, m.reason]),
  ).toEqual([["a", "email"]]);
});
it("matches by full name, ignoring accents and case", () => {
  expect(
    findPersonMatches(people, {
      firstName: "alex",
      lastName: "EJEMPLO",
      email: "",
    }).map((m) => [m.id, m.reason]),
  ).toEqual([["b", "name"]]);
});
it("does not match a shared surname or an empty name", () => {
  expect(
    findPersonMatches(people, {
      firstName: "Eva",
      lastName: "Ficticia",
      email: "",
    }),
  ).toEqual([]);
  expect(
    findPersonMatches(people, { firstName: "", lastName: "", email: "" }),
  ).toEqual([]);
});
it("reports a person once, preferring the email reason", () => {
  expect(
    findPersonMatches(people, {
      firstName: "Ana",
      lastName: "Ficticia",
      email: "ana@ejemplo.test",
    }),
  ).toEqual([{ id: "a", name: "Ana Ficticia", reason: "email" }]);
});
it("skips whoever the form just added, and still finds the others", () => {
  const input = { firstName: "Ana", lastName: "Ficticia", email: "" };
  expect(findPersonMatches(people, input, "a")).toEqual([]);
  expect(findPersonMatches(people, input, "b").map((m) => m.id)).toEqual(["a"]);
});
