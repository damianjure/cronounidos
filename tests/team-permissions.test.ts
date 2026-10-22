import { it, expect, vi } from "vitest";
import { teamPermissions } from "@/lib/team-permissions";
const teams = Array.from({ length: 6 }, (_, i) => ({ id: String(i) }));
it("verified global grants remove twelve redundant calls for six teams", async () => {
  const query = vi.fn();
  const result = await teamPermissions(
    teams,
    { assign: true, edit: true },
    query,
  );
  expect(query).not.toHaveBeenCalled();
  expect(result.every((r) => r.assign && r.edit)).toBe(true);
});
it("keeps team-scoped denials and queries only the non-global permission", async () => {
  const query = vi.fn(async (id: string) => ({
    data: id === "1",
    error: null,
  }));
  const result = await teamPermissions(
    teams,
    { assign: true, edit: false },
    query,
  );
  expect(query).toHaveBeenCalledTimes(6);
  expect(result.filter((r) => r.edit)).toEqual([
    { id: "1", assign: true, edit: true },
  ]);
});
it("without globals queries both actions and fails closed on transport/permission errors", async () => {
  const query = vi.fn(async () => ({ data: false, error: null }));
  expect(
    (await teamPermissions(teams, { assign: false, edit: false }, query)).every(
      (r) => !r.assign && !r.edit,
    ),
  ).toBe(true);
  expect(query).toHaveBeenCalledTimes(12);
  await expect(
    teamPermissions(teams, { assign: false, edit: false }, async () => ({
      data: true,
      error: { message: "private" },
    })),
  ).rejects.toThrow();
});
