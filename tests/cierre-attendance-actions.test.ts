import { beforeEach, expect, it, vi } from "vitest";
import { withCode } from "./helpers/db-error-variants";
import * as actions from "@/app/(interno)/cronograma/[id]/cierre/attendance-actions";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(path);
  },
}));

const meetingId = "11111111-1111-4111-8111-111111111111";
const teamId = "22222222-2222-4222-8222-222222222222";
const personId = "33333333-3333-4333-8333-333333333333";
const cierre = `/cronograma/${meetingId}/cierre`;
const team = {
  meetingId,
  teamId,
  personId,
  state: "partial",
  note: "  Se retiró  ",
};
const nonTeam = {
  meetingId,
  attendeeId: personId,
  state: "worked",
  note: "  Participó  ",
};
function form(values: Record<string, string>) {
  const f = new FormData();
  for (const [key, value] of Object.entries(values)) f.set(key, value);
  return f;
}

beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({ state: "approved", client: { rpc: m.rpc } });
  m.rpc.mockResolvedValue({ error: null });
});

it("saves a team row without leaving the place", async () => {
  expect(actions).toHaveProperty("setCierreParticipation");
  const setCierreParticipation = Reflect.get(actions, "setCierreParticipation");
  await expect(setCierreParticipation(form(team))).resolves.toEqual({
    message: "",
  });
  expect(m.rpc).toHaveBeenCalledExactlyOnceWith("set_participation", {
    p_meeting: meetingId,
    p_team: teamId,
    p_person: personId,
    p_state: "partial",
    p_note: "Se retiró",
  });
  expect(m.revalidate.mock.calls).toEqual([[cierre]]);
});

it.each(["participant", "guest"])(
  "saves a %s with the non-team contract",
  async (kind) => {
    expect(actions).toHaveProperty("setNonTeamParticipation");
    const setNonTeamParticipation = Reflect.get(
      actions,
      "setNonTeamParticipation",
    );
    await expect(
      setNonTeamParticipation(form({ ...nonTeam, kind })),
    ).resolves.toEqual({ message: "" });
    expect(m.rpc).toHaveBeenCalledExactlyOnceWith(
      "set_non_team_participation",
      {
        p_meeting: meetingId,
        p_kind: kind,
        p_attendee: personId,
        p_state: "worked",
        p_note: "Participó",
      },
    );
    expect(m.revalidate.mock.calls).toEqual([[cierre]]);
  },
);

it.each(["setCierreParticipation", "setNonTeamParticipation"])(
  "%s valida cada intento y nunca revalida un rechazo",
  async (name) => {
    expect(actions).toHaveProperty(name);
    const save = Reflect.get(actions, name);
    const initial =
      name === "setCierreParticipation" ? team : { ...nonTeam, kind: "guest" };
    for (const values of [
      { ...initial, state: "unconfirmed" },
      { ...initial, note: "x".repeat(201) },
      name === "setCierreParticipation"
        ? { ...team, teamId: "bad" }
        : { ...nonTeam, kind: "person" },
    ])
      await expect(save(form(values))).resolves.toEqual({
        message: "Elegí un estado válido y una nota de hasta 200 caracteres.",
      });
    expect(m.rpc).not.toHaveBeenCalled();
    m.access.mockResolvedValueOnce({ state: "pending" });
    await expect(save(form(initial))).rejects.toThrow("/ingresar");
    expect(m.rpc).not.toHaveBeenCalled();
    for (const [message, code] of [
      ["Forbidden", "No tenés permiso para corregir esta participación."],
      [
        "timeout",
        "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
      ],
    ]) {
      m.rpc.mockResolvedValueOnce({ error: withCode(message) });
      await expect(save(form(initial))).resolves.toEqual({ message: code });
    }
    expect(m.rpc).toHaveBeenCalledTimes(2);
    expect(m.revalidate).not.toHaveBeenCalled();
  },
);
