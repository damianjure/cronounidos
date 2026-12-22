import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  redirect: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@/lib/editor/server", () => ({
  editorContext: vi.fn(),
  meetingEditorContext: vi.fn(),
  EditorPermissionDeniedError: class extends Error {},
}));

import {
  cancelRehearsalInvitation,
  createTeamRehearsal,
  inviteRehearsalTeam,
  respondRehearsalInvitation,
  withdrawRehearsalTeam,
} from "../src/lib/rehearsal-actions";

// Plan 4.3 (DECISIONS 25/11/2026, «Ensayos unificados con la reunión»): el
// ensayo se crea desde «Nueva reunión» (tarjeta «Ensayo de mi equipo»), se
// invita desde «Personas» de la reunión y se responde desde Inicio. Las
// pantallas `/ensayos` ya no existen.
const org = "11111111-1111-4111-8111-111111111111";
const team = "22222222-2222-4222-8222-222222222222";
const invited = "33333333-3333-4333-8333-333333333333";
const meeting = "44444444-4444-4444-8444-444444444444";
const invitation = "55555555-5555-4555-8555-555555555555";

let rpc: ReturnType<typeof vi.fn>;
// Meetings the team already has at that date and time.
let same: { data: unknown; error: unknown };
const from = () => {
  const query: Record<string, unknown> = {};
  for (const k of ["select", "eq", "neq"]) query[k] = () => query;
  query.limit = () => Promise.resolve(same);
  return query;
};
const calls = () => rpc.mock.calls.map(([name, args]) => [name, args]);

function form(values: Record<string, string>, multiple: string[][] = []) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  for (const [key, ...rest] of multiple)
    for (const value of rest) data.append(key, value);
  return data;
}
const rehearsal = (extra: Record<string, string> = {}, invite: string[] = []) =>
  form(
    {
      teamId: team,
      title: "Ensayo de Luces",
      date: "2030-01-07",
      startLocalTime: "19:00",
      ...extra,
    },
    invite.length ? [["inviteTeamIds", ...invite]] : [],
  );

beforeEach(() => {
  m.redirect.mockReset();
  m.revalidate.mockReset();
  same = { data: [], error: null };
  rpc = vi.fn((name: string) =>
    Promise.resolve(
      name === "create_team_rehearsal"
        ? { data: { id: meeting }, error: null }
        : { data: null, error: null },
    ),
  );
  m.access.mockResolvedValue({
    state: "approved",
    orgId: org,
    client: { rpc, from },
  });
});

describe("«Ensayo de mi equipo» crea la reunión del equipo", () => {
  it("las tres preguntas crean un ensayo y abren la reunión", async () => {
    await createTeamRehearsal({ message: "" }, rehearsal());
    expect(calls()).toEqual([
      [
        "create_team_rehearsal",
        {
          p_team: team,
          p_metadata: {
            title: "Ensayo de Luces",
            date: "2030-01-07",
            startLocalTime: "19:00",
            timezone: "America/Argentina/Buenos_Aires",
          },
        },
      ],
    ]);
    expect(m.redirect).toHaveBeenCalledWith(
      `/cronograma/${meeting}?creada=1&ensayo=1`,
    );
    expect(m.revalidate).toHaveBeenCalledWith("/cronograma");
  });

  it("los equipos de la pregunta 3 reciben su invitación después del alta", async () => {
    await createTeamRehearsal({ message: "" }, rehearsal({}, [invited]));
    expect(calls().map(([name]) => name)).toEqual([
      "create_team_rehearsal",
      "invite_team_to_rehearsal",
    ]);
    expect(calls()[1][1]).toEqual({
      p_meeting: meeting,
      p_team: invited,
    });
  });

  it("una invitación fallida no borra el ensayo creado: se avisa en la reunión", async () => {
    rpc.mockImplementation((name: string) =>
      Promise.resolve(
        name === "create_team_rehearsal"
          ? { data: { id: meeting }, error: null }
          : {
              data: null,
              error: { code: "CU510", message: "Already invited" },
            },
      ),
    );
    await createTeamRehearsal({ message: "" }, rehearsal({}, [invited]));
    expect(m.redirect).toHaveBeenCalledWith(
      `/cronograma/${meeting}?creada=1&ensayo=invitaciones`,
    );
  });

  it("el equipo dueño no se invita a sí mismo y no se crea nada", async () => {
    const result = await createTeamRehearsal(
      { message: "" },
      rehearsal({}, [team]),
    );
    expect(result).toMatchObject({
      fieldErrors: {
        inviteTeamIds: expect.stringContaining("no se invita a sí mismo"),
      },
    });
    expect(rpc).not.toHaveBeenCalled();
    expect(m.redirect).not.toHaveBeenCalled();
  });

  it.each([
    ["sin fecha", { date: "" }, "date"],
    ["sin equipo", { teamId: "" }, "teamId"],
    ["sin nombre", { title: "  " }, "title"],
    ["hora inválida", { startLocalTime: "25" }, "startLocalTime"],
  ])(
    "%s: error de campo antes de tocar la base",
    async (_case, patch, field) => {
      const result = await createTeamRehearsal(
        { message: "" },
        rehearsal(patch),
      );
      expect(result.fieldErrors).toHaveProperty(field);
      expect(rpc).not.toHaveBeenCalled();
      expect(m.redirect).not.toHaveBeenCalled();
    },
  );

  it("quien no es Responsable recibe el aviso, no un error de red", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { code: "42501", message: "Forbidden" },
    });
    const result = await createTeamRehearsal({ message: "" }, rehearsal());
    expect(result.message).toBe(
      "Solo el Responsable de un equipo crea sus reuniones.",
    );
    expect(m.redirect).not.toHaveBeenCalled();
  });
});

describe("avisos antes de crear la reunión de equipo", () => {
  it("avisa que el equipo ya tiene una reunión a esa hora, con enlace", async () => {
    same = { data: [{ id: invitation }], error: null };
    const result = await createTeamRehearsal({ message: "" }, rehearsal());
    expect(result).toEqual({
      message:
        "Tu equipo ya tiene una reunión a esa hora. Marcá «Crear igual» para continuar.",
      fieldErrors: { overlap: "overlap", see: invitation },
    });
    expect(rpc).not.toHaveBeenCalled();
    await createTeamRehearsal({ message: "" }, rehearsal({ ack: "yes" }));
    expect(calls()[0][0]).toBe("create_team_rehearsal");
  });

  it("avisa que la fecha ya pasó", async () => {
    const result = await createTeamRehearsal(
      { message: "" },
      rehearsal({ date: "2020-01-05" }),
    );
    expect(result.message).toBe(
      "Esa fecha ya pasó. Marcá «Crear igual» para continuar.",
    );
    expect(rpc).not.toHaveBeenCalled();
  });

  it("una lectura fallida no crea nada", async () => {
    same = { data: null, error: { message: "boom" } };
    const result = await createTeamRehearsal({ message: "" }, rehearsal());
    expect(result.message).toMatch(/Reintentá/);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("invitar y responder equipos desde la reunión", () => {
  it("invitar vuelve a Personas con el código de resultado", async () => {
    await inviteRehearsalTeam(form({ meeting, team: invited, invitation: "" }));
    expect(calls()[0][1]).toEqual({ p_meeting: meeting, p_team: invited });
    expect(m.redirect).toHaveBeenCalledWith(
      `/cronograma/${meeting}/personas?ensayo=invitacion`,
    );
    expect(m.revalidate).toHaveBeenCalledWith(
      `/cronograma/${meeting}/personas`,
    );
  });

  it("una invitación repetida muestra su propio mensaje", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { code: "CU510", message: "Already invited" },
    });
    await inviteRehearsalTeam(form({ meeting, team: invited }));
    expect(m.redirect).toHaveBeenCalledWith(
      `/cronograma/${meeting}/personas?ensayo=repetida`,
    );
  });

  it("cancelar solo se ofrece sin respuesta y el código lo dice", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { code: "CU515", message: "Only pending" },
    });
    await cancelRehearsalInvitation(form({ meeting, invitation }));
    expect(calls()[0][1]).toEqual({ p_invitation: invitation });
    expect(m.redirect).toHaveBeenCalledWith(
      `/cronograma/${meeting}/personas?ensayo=pendiente`,
    );
  });

  it("retirar un equipo pide confirmación antes de llamar a la base", async () => {
    await withdrawRehearsalTeam(form({ meeting, invitation }));
    expect(rpc).not.toHaveBeenCalled();
    expect(m.redirect).toHaveBeenCalledWith(
      `/cronograma/${meeting}/personas?ensayo=confirmar`,
    );
  });

  it("retirar con confirmación llama a la base y avisa", async () => {
    await withdrawRehearsalTeam(form({ meeting, invitation, confirm: "yes" }));
    expect(calls()[0][1]).toEqual({ p_invitation: invitation });
    expect(m.redirect).toHaveBeenCalledWith(
      `/cronograma/${meeting}/personas?ensayo=retirada`,
    );
  });

  it("la respuesta del equipo invitado sigue ocurriendo en Inicio", async () => {
    await respondRehearsalInvitation(
      form({ invitation, accept: "si", date: "2026-12-29" }),
    );
    // The day on screen travels with the answer.
    expect(calls()[0][1]).toEqual({
      p_invitation: invitation,
      p_accept: true,
      p_date: "2026-12-29",
    });
    expect(m.redirect).toHaveBeenCalledWith("/inicio?ensayo=aceptado");
  });

  it("un fallo al responder no dice que aceptó", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { code: "CU002", message: "Meeting closed" },
    });
    await respondRehearsalInvitation(
      form({ invitation, accept: "si", date: "2026-12-29" }),
    );
    expect(m.redirect).toHaveBeenCalledWith("/inicio?ensayo=error");
  });

  it("si la fecha cambió mientras respondía, lo dice y no da la respuesta por buena", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { code: "CU001", message: "Version conflict" },
    });
    await respondRehearsalInvitation(
      form({ invitation, accept: "si", date: "2026-12-24" }),
    );
    expect(m.redirect).toHaveBeenCalledWith("/inicio?ensayo=fecha");
  });
});
