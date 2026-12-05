import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
import { setParticipationLead } from "../src/app/(interno)/cronograma/[id]/puestos/actions";

const meeting = "70000000-0000-4000-8000-000000000001";
const team = "70000000-0000-4000-8000-000000000002";
const person = "70000000-0000-4000-8000-000000000003";
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
beforeEach(() => {
  vi.resetAllMocks();
  m.rpc.mockResolvedValue({ data: null, error: null });
});

it("elige por la función de la base y vuelve a Personas", async () => {
  await expect(
    setParticipationLead(
      form({ meetingId: meeting, teamId: team, personId: person }),
    ),
  ).rejects.toThrow(`REDIRECT /cronograma/${meeting}/personas?ok=1`);
  expect(m.rpc).toHaveBeenCalledWith("set_participation_lead", {
    p_meeting: meeting,
    p_team: team,
    p_person: person,
  });
});

it("«Sin elegir» manda null", async () => {
  await expect(
    setParticipationLead(
      form({ meetingId: meeting, teamId: team, personId: "" }),
    ),
  ).rejects.toThrow("REDIRECT");
  expect(m.rpc).toHaveBeenCalledWith("set_participation_lead", {
    p_meeting: meeting,
    p_team: team,
    p_person: null,
  });
});

it("datos inválidos no llaman a la base", async () => {
  await expect(
    setParticipationLead(
      form({ meetingId: meeting, teamId: "x", personId: person }),
    ),
  ).rejects.toThrow(`REDIRECT /cronograma/${meeting}/personas?error=datos`);
  expect(m.rpc).not.toHaveBeenCalled();
});
