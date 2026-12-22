import { expect, it, vi } from "vitest";
import {
  loadPendingProposals,
  proposalKey,
  removeFromTeamNote,
} from "@/lib/remove-from-team";

const BASE =
  "Pierde el acceso y los permisos que tenía en este equipo, y se quitan sus asignaciones futuras. Conserva su cuenta y sus otros equipos.";

it("says what is lost, and the proposal only when there is one", () => {
  expect(removeFromTeamNote()).toBe(BASE);
  expect(removeFromTeamNote({ proposed: true })).toBe(
    `${BASE} También se cancela la propuesta de ser Responsable.`,
  );
  expect(removeFromTeamNote({ responsible: true })).toBe(
    `Deja de ser Responsable. ${BASE}`,
  );
});

const client = (tables: Record<string, unknown>) =>
  ({
    from: vi.fn((table: string) => {
      const q: Record<string, unknown> = {
        then: (r: (v: unknown) => unknown) => r(tables[table]),
      };
      for (const k of ["select", "eq", "in"]) q[k] = () => q;
      return q;
    }),
  }) as unknown as Parameters<typeof loadPendingProposals>[0];

it("matches a proposal to the person and the team", async () => {
  const found = await loadPendingProposals(
    client({
      team_responsible_proposals: {
        data: [
          { team_id: "t1", user_id: "u1" },
          { team_id: "t2", user_id: "u2" },
        ],
      },
      profiles: { data: [{ user_id: "u1", person_id: "p1" }] },
    }),
    "org",
  );
  expect([...found]).toEqual([proposalKey("t1", "p1")]);
});

it("a failed read only drops the sentence", async () => {
  const found = await loadPendingProposals(
    client({ team_responsible_proposals: { data: null, error: {} } }),
    "org",
  );
  expect(found.size).toBe(0);
});
