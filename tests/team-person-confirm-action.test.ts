import { beforeEach, expect, it, vi } from "vitest";

// «Agregar persona» (29/12/2026): asking, confirming (the invitation goes out
// then, in the name of who confirms) and what the sheet reads.
const m = vi.hoisted(() => ({
  rpc: vi.fn(),
  row: vi.fn(),
  people: vi.fn(),
  send: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/directory-invitation", () => ({
  sendDirectoryInvitation: m.send,
}));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({
    state: "approved",
    orgId: "o",
    client: {
      rpc: m.rpc,
      from: () => {
        const c: Record<string, unknown> = {};
        for (const k of ["select", "eq", "or", "order"]) c[k] = () => c;
        c.maybeSingle = m.row;
        c.then = (ok: (v: unknown) => unknown) =>
          Promise.resolve(m.people()).then(ok);
        return c;
      },
    },
  }),
}));
import { loadAddPeople } from "@/app/(interno)/agregar-persona-actions";
import {
  askTeamPerson,
  resolveTeamPersonRequest,
  type TeamPersonAsk,
} from "@/app/(interno)/team-person-request-actions";
import { addTeamPerson } from "@/app/(interno)/mi-area/invitaciones-actions";

const id = (n: number) =>
  `11111111-1111-4111-8111-${String(n).padStart(12, "0")}`;
const [team, person, request] = [1, 2, 3].map(id);
const called = () => m.rpc.mock.calls.map(([name]) => name);
beforeEach(() => {
  vi.resetAllMocks();
  m.rpc.mockResolvedValue({ data: id(9), error: null });
  m.people.mockReturnValue({ data: [], error: null });
  m.send.mockResolvedValue({ ok: true, message: "hecho" });
});

const ask = (over: Partial<TeamPersonAsk> = {}) =>
  askTeamPerson({
    team,
    person: null,
    firstName: " Lucía ",
    lastName: "Prueba",
    note: "",
    email: " l@example.invalid ",
    request,
    ...over,
  });
it("asking only asks: nobody is created, added or invited", async () => {
  expect(await ask()).toEqual({ success: "Pedido enviado." });
  expect(m.rpc.mock.calls).toEqual([
    [
      "ask_team_person",
      {
        p_org: "o",
        p_team: team,
        p_first: "Lucía",
        p_last: "Prueba",
        p_note: null,
        p_request: request,
        p_person: null,
        p_email: "l@example.invalid",
      },
    ],
  ]);
  expect(m.send).not.toHaveBeenCalled();
});
it("someone of the directory travels by id, and what is missing never reaches the database", async () => {
  await ask({ person, email: null });
  expect(m.rpc.mock.calls[0][1]).toMatchObject({
    p_person: person,
    p_first: null,
    p_email: null,
  });
  m.rpc.mockClear();
  expect((await ask({ lastName: " " })).error).toMatch(/apellido/);
  expect((await ask({ email: "no" })).error).toMatch(/correo/);
  expect(m.rpc).not.toHaveBeenCalled();
});

const accept = () => {
  const form = new FormData();
  form.set("request", request);
  form.set("decision", "accept");
  return resolveTeamPersonRequest({}, form);
};
const outcome = (
  data: string,
  invited: unknown = { data: id(9), error: null },
) =>
  m.rpc.mockImplementation(async (name: string) =>
    name === "invite_person_access" ? invited : { data, error: null },
  );
const stored = (email: string | null) =>
  m.row.mockResolvedValue({
    data: { team_id: team, person_id: person, email },
    error: null,
  });
it("confirming sends the invitation, as Integrante of that team only", async () => {
  outcome("accepted");
  stored("l@example.invalid");
  expect((await accept()).success).toBe(
    "Persona agregada al equipo. Invitación enviada a l@example.invalid.",
  );
  expect(m.rpc).toHaveBeenCalledWith("invite_person_access", {
    p_org: "o",
    p_person: person,
    p_email: "l@example.invalid",
    p_special: null,
    p_levels: [{ team, level: "collaborator" }],
  });
  expect(m.send).toHaveBeenCalledTimes(1);
});
it("without an email, with an account or already closed, no invitation goes out", async () => {
  outcome("accepted");
  stored(null);
  expect((await accept()).success).toBe("Persona agregada al equipo.");
  stored("l@example.invalid");
  outcome("offered");
  expect((await accept()).success).toMatch(/Falta que lo acepte/);
  outcome("expired");
  expect((await accept()).success).toMatch(/vencido/);
  expect(called()).not.toContain("invite_person_access");
  expect(m.send).not.toHaveBeenCalled();
});
it("says when the person is in the team and the invitation did not go out", async () => {
  outcome("accepted", { data: null, error: { code: "CU512" } });
  stored("l@example.invalid");
  expect((await accept()).success).toMatch(
    /Persona agregada al equipo\. Faltó la invitación:/,
  );
});

it("reports an unchecked invitation after accepting and can finish on retry", async () => {
  outcome("accepted");
  m.row.mockResolvedValue({ data: null, error: { code: "57014" } });
  expect((await accept()).success).toMatch(
    /Persona agregada al equipo\. No se pudo comprobar la invitación/,
  );
  expect(called()).not.toContain("invite_person_access");
  expect(m.send).not.toHaveBeenCalled();

  stored("l@example.invalid");
  expect((await accept()).success).toContain(
    "Invitación enviada a l@example.invalid.",
  );
  expect(m.send).toHaveBeenCalledTimes(1);
});

it("Coordinación stores a new person through the directory, never twice by name", async () => {
  const add = (allowDuplicate = false) =>
    addTeamPerson({
      team,
      create: "directory",
      firstName: "Ana",
      lastName: "Ficticia",
      email: null,
      roles: [],
      allowDuplicate,
    });
  expect(await add()).toMatchObject({ ok: true, personId: id(9) });
  expect(called()).toEqual(["create_directory_person"]);
  expect(m.rpc.mock.calls[0][1].p_data).toMatchObject({
    firstName: "Ana",
    teams: [{ teamId: team, roleIds: [] }],
    access: null,
  });
  m.rpc.mockClear();
  m.people.mockReturnValue({
    data: [{ id: person, first_name: "ana", last_name: "FICTICIA" }],
    error: null,
  });
  expect(await add()).toMatchObject({ ok: false, duplicate: true });
  expect(m.rpc).not.toHaveBeenCalled();
  expect(await add(true)).toMatchObject({ ok: true });
});

it("the sheet reads one team's people, and a refusal is not an empty list", async () => {
  m.rpc.mockResolvedValue({
    data: [
      {
        person,
        user: null,
        name: "Eva",
        inTeam: false,
        account: false,
        role: false,
        self: false,
        invited: false,
        asked: false,
      },
    ],
    error: null,
  });
  const read = () => loadAddPeople({ id: team, mode: "ask", invite: false });
  expect((await read())?.rows).toMatchObject([{ id: person, action: "ask" }]);
  m.rpc.mockResolvedValue({ data: null, error: { code: "42501" } });
  expect(await read()).toBeNull();
});
