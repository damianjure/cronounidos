import { beforeEach, expect, it, vi } from "vitest";
import * as actions from "@/app/(interno)/cronograma/[id]/participacion/actions";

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
const old = `/cronograma/${meetingId}/participacion`;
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

it("el formulario por equipo vuelve a Cierre y mantiene vigente la ruta anterior", async () => {
  expect(actions).toHaveProperty("setCierreParticipation");
  const setCierreParticipation = Reflect.get(actions, "setCierreParticipation");
  await expect(setCierreParticipation(form(team))).rejects.toThrow(
    `${cierre}?asistencia=ok`,
  );
  expect(m.rpc).toHaveBeenCalledExactlyOnceWith("set_participation", {
    p_meeting: meetingId,
    p_team: teamId,
    p_person: personId,
    p_state: "partial",
    p_note: "Se retiró",
  });
  expect(m.revalidate.mock.calls).toEqual([[old], [cierre]]);
});

it.each(["participant", "guest"])(
  "registra %s con el contrato no-equipo y vuelve a Cierre",
  async (kind) => {
    expect(actions).toHaveProperty("setNonTeamParticipation");
    const setNonTeamParticipation = Reflect.get(
      actions,
      "setNonTeamParticipation",
    );
    await expect(
      setNonTeamParticipation(form({ ...nonTeam, kind })),
    ).rejects.toThrow(`${cierre}?asistencia=ok`);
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
      await expect(save(form(values))).rejects.toThrow(
        `${cierre}?asistencia=datos`,
      );
    expect(m.rpc).not.toHaveBeenCalled();
    m.access.mockResolvedValueOnce({ state: "pending" });
    await expect(save(form(initial))).rejects.toThrow("/ingresar");
    expect(m.rpc).not.toHaveBeenCalled();
    for (const [message, code] of [
      ["Forbidden", "permiso"],
      ["timeout", "guardar"],
    ]) {
      m.rpc.mockResolvedValueOnce({ error: { message } });
      await expect(save(form(initial))).rejects.toThrow(
        `${cierre}?asistencia=${code}`,
      );
    }
    expect(m.rpc).toHaveBeenCalledTimes(2);
    expect(m.revalidate).not.toHaveBeenCalled();
  },
);

it("la pantalla histórica conserva su destino de éxito y su permiso en la base", async () => {
  await expect(actions.setParticipation(form(team))).rejects.toThrow(
    `${old}?ok=1`,
  );
  expect(m.rpc).toHaveBeenCalledExactlyOnceWith("set_participation", {
    p_meeting: meetingId,
    p_team: teamId,
    p_person: personId,
    p_state: "partial",
    p_note: "Se retiró",
  });
  m.rpc.mockResolvedValueOnce({ error: { message: "Forbidden" } });
  await expect(actions.setParticipation(form(team))).rejects.toThrow(
    `${old}?error=permiso`,
  );
  expect(m.revalidate).toHaveBeenCalledWith(old);
});
