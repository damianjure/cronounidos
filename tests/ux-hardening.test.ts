import { describe, it, expect } from "vitest";
import {
  fieldErrors,
  directoryFilters,
  directoryFilterUrl,
} from "../src/lib/ux-forms";
describe("UX hardening helpers", () => {
  it("maps only known fields and keeps the first error", () => {
    expect(
      fieldErrors(
        [
          { path: ["first_name"] },
          { path: ["secret"] },
          { path: ["first_name"] },
        ],
        { first_name: { name: "firstName", message: "Ingresá el nombre." } },
      ),
    ).toEqual({ firstName: "Ingresá el nombre." });
  });
  it("bounds directory filters and never serializes names or unrelated query data", () => {
    expect(
      directoryFilters(
        new URLSearchParams("status=invalid&sort=bad&filterTeam=bad"),
      ),
    ).toEqual({ state: "all", sort: "asc", team: "" });
    const id = "00000000-0000-4000-8000-000000000001";
    expect(
      directoryFilters(
        new URLSearchParams(`status=active&sort=desc&filterTeam=${id}`),
      ),
    ).toEqual({ state: "active", sort: "desc", team: id });
    const result = directoryFilterUrl(
      "/crono/personas",
      new URLSearchParams("view=equipos&team=" + id + "&q=privado&error=old"),
      { state: "inactive", sort: "desc", team: "none" },
    );
    expect(result).toBe(
      `/crono/personas?view=equipos&team=${id}&status=inactive&sort=desc&filterTeam=none`,
    );
  });
});
