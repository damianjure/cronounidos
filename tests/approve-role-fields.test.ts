import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ role: "member" }));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: () => [state.role, vi.fn()],
}));
import { ApproveRoleFields } from "@/components/admin/approve-role-fields";

const teams = [{ id: "t1", name: "Música" }];
const render = (role: string) => {
  state.role = role;
  return renderToStaticMarkup(createElement(ApproveRoleFields, { teams }));
};

describe("approve role fields", () => {
  it.each(["member", "editor", "planner", "admin"])(
    "does not offer or submit a team for %s",
    (role) => {
      const html = render(role);
      expect(html).toContain('name="role"');
      expect(html).not.toContain('name="teamId"');
      expect(html).not.toContain("Sin equipo");
    },
  );

  it("asks for a required team only for Responsable de equipo", () => {
    const html = render("leader");
    expect(html).toContain('name="teamId"');
    expect(html).toMatch(/<select[^>]*name="teamId"[^>]*required/);
    expect(html).toContain("Música");
  });
});
