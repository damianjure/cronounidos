import { describe, expect, it } from "vitest";
import { toNavContext } from "@/lib/nav-context";

const team = "6f1b8f0e-8f5e-4c63-9a3d-0a8f3f4f2a11";
describe("toNavContext", () => {
  it("maps own area rows and the special role", () => {
    expect(
      toNavContext(
        [
          {
            team_id: team,
            level: "responsible",
            teams: { name: "Multimedia" },
          },
        ],
        [{ role: "production" }],
        false,
      ),
    ).toEqual({
      admin: false,
      special: "production",
      areas: [{ teamId: team, name: "Multimedia", level: "responsible" }],
    });
  });
  it("treats the admin permission or role as admin", () => {
    expect(toNavContext([], [], true)?.admin).toBe(true);
    expect(toNavContext([], [{ role: "admin" }], false)?.admin).toBe(true);
  });
  it("returns null on unexpected rows so the menu falls back", () => {
    expect(toNavContext([{ team_id: "x" }], [], false)).toBeNull();
    expect(toNavContext(null, [], false)).toBeNull();
  });
});
