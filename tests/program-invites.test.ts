import { beforeEach, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({
  rpc: vi.fn(),
  send: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({
    state: "approved",
    orgId: "o",
    client: { rpc: m.rpc },
  }),
}));
vi.mock("@/lib/directory-invitation", () => ({
  sendDirectoryInvitation: m.send,
}));
import {
  accessOptions,
  teamAccessOptions,
  canInviteProgramAccess,
  parseAccess,
} from "@/lib/program-invites";
import { ProgramInvitations } from "@/components/program-invitations";
import { inviteProgramAccess } from "@/app/(interno)/personas/invitaciones-actions";

const P = "11111111-1111-4111-8111-111111111111";
const M = "22222222-2222-4222-8222-222222222222";
const G = "44444444-4444-4444-8444-444444444444";
const person = "33333333-3333-4333-8333-333333333333";
const teams = [
  {
    id: P,
    name: "Programa",
    active: true,
    area_key: "program",
    program_managed: false,
  },
  // A base team stays out even if someone flagged it as run by Programa.
  {
    id: M,
    name: "Música",
    active: true,
    area_key: "music",
    program_managed: true,
  },
  {
    id: G,
    name: "Acogida",
    active: true,
    area_key: null,
    program_managed: true,
  },
  {
    id: "x",
    name: "Vieja",
    active: false,
    area_key: null,
    program_managed: true,
  },
];
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
beforeEach(() => {
  m.rpc.mockReset();
  m.send.mockReset();
});

it("only the Responsable de Programa sees the option; a team Responsable, an Integrante and others do not", () => {
  expect(canInviteProgramAccess({ programLevel: "responsible" })).toBe(true);
  expect(canInviteProgramAccess({ programLevel: "collaborator" })).toBe(false);
  expect(canInviteProgramAccess({ programLevel: null })).toBe(false);
  expect(canInviteProgramAccess(null)).toBe(false);
});

it("offers Pastor, Integrante of any active team and Responsable only of the teams Programa runs", () => {
  expect(accessOptions(teams).map((o) => o.label)).toEqual([
    "Pastor",
    "Integrante de Coordinación",
    "Integrante de Música",
    "Integrante de Acogida",
    "Responsable de Acogida",
  ]);
});

it("uses the area key, not the stored name, without changing option values", () => {
  expect(
    accessOptions([
      { ...teams[0], name: "Nombre guardado" },
      { ...teams[2], name: "Programa" },
    ]),
  ).toEqual([
    { value: "pastor", label: "Pastor" },
    { value: `collaborator:${P}`, label: "Integrante de Coordinación" },
    { value: `collaborator:${G}`, label: "Integrante de Programa" },
    { value: `responsible:${G}`, label: "Responsable de Programa" },
  ]);
});

it("parses the access choice and rejects anything else", () => {
  expect(parseAccess("pastor")).toEqual({ special: "consulta", levels: [] });
  expect(parseAccess(`collaborator:${P}`)).toEqual({
    special: null,
    levels: [{ team: P, level: "collaborator" }],
  });
  for (const bad of ["admin", "owner:" + P, "collaborator:x", "", null])
    expect(parseAccess(bad)).toBeNull();
});

it("the panel renders the options and says delivery is not confirmed", () => {
  const html = renderToStaticMarkup(
    createElement(ProgramInvitations, {
      people: [{ id: person, name: "Ana Prueba" }],
      options: accessOptions(teams),
    }),
  );
  expect(html).toContain("Invitar con acceso");
  expect(html).toContain("Responsable de Acogida");
  // The person is searched by typing, not listed in a select.
  expect(html).toContain('role="combobox"');
  expect(html).toMatch(/no confirma|no promete|no garantiza/i);
});

it("forwards the chosen access to invite_person_access and then sends", async () => {
  m.rpc.mockResolvedValue({ data: "req-1", error: null });
  m.send.mockResolvedValue({ ok: true, message: "hecho" });
  const r = await inviteProgramAccess(
    { message: "" },
    form({ person, email: "ana@example.invalid", access: `responsible:${M}` }),
  );
  expect(m.rpc).toHaveBeenCalledWith("invite_person_access", {
    p_org: "o",
    p_person: person,
    p_email: "ana@example.invalid",
    p_special: null,
    p_levels: [{ team: M, level: "responsible" }],
  });
  expect(r.ok).toBe(true);
});

it("a refusal from the database sends nothing and invalid input never reaches it", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "Forbidden" } });
  const r = await inviteProgramAccess(
    { message: "" },
    form({ person, email: "ana@example.invalid", access: "pastor" }),
  );
  expect(r.ok).toBeFalsy();
  expect(m.send).not.toHaveBeenCalled();
  m.rpc.mockClear();
  await inviteProgramAccess(
    { message: "" },
    form({ person, email: "no-es-correo", access: "pastor" }),
  );
  await inviteProgramAccess(
    { message: "" },
    form({ person, email: "a@example.invalid", access: "admin" }),
  );
  expect(m.rpc).not.toHaveBeenCalled();
});

it("a team Responsable's panel offers only Integrante of their own team", () => {
  expect(teamAccessOptions({ id: M, name: "Música" })).toEqual([
    { value: `collaborator:${M}`, label: "Integrante de Música" },
  ]);
});

it("the shared panel is reused for the team: own title, one preselected option, no Pastor or Responsable", () => {
  const html = renderToStaticMarkup(
    createElement(ProgramInvitations, {
      title: "Invitar al equipo",
      intro: "Invitás como Integrante a alguien de la lista del equipo.",
      people: [{ id: person, name: "Ana Prueba" }],
      options: teamAccessOptions({ id: M, name: "Música" }),
    }),
  );
  expect(html).toContain("Invitar al equipo");
  expect(html).toContain("Integrante de Música");
  expect(html).not.toContain("Pastor");
  expect(html).not.toContain("Responsable de");
  // One choice is not a question: it travels hidden.
  expect(html).toMatch(
    /<input type="hidden" name="access" value="collaborator:[^"]+"/,
  );
  expect(html).not.toContain('name="access" required');
});

it("inside a sheet it still says what the person is invited as", () => {
  const html = renderToStaticMarkup(
    createElement(ProgramInvitations, {
      people: [{ id: person, name: "Ana Prueba" }],
      options: teamAccessOptions({ id: M, name: "Música" }),
      bare: true,
    }),
  );
  expect(html).toContain("Entra como Integrante de Música.");
});

it("inviting also refreshes the team page", async () => {
  m.rpc.mockResolvedValue({ data: "req-1", error: null });
  m.send.mockResolvedValue({ ok: true, message: "hecho" });
  await inviteProgramAccess(
    { message: "" },
    form({ person, email: "ana@example.invalid", access: `collaborator:${M}` }),
  );
  expect(m.revalidate).toHaveBeenCalledWith("/personas");
  expect(m.revalidate).toHaveBeenCalledWith("/mi-area/equipo");
});

it("a team Responsable's refused invitation (another team, Pastor) sends nothing", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "Forbidden" } });
  for (const access of [`collaborator:${P}`, "pastor", `responsible:${M}`]) {
    const r = await inviteProgramAccess(
      { message: "" },
      form({ person, email: "ana@example.invalid", access }),
    );
    expect(r.ok).toBeFalsy();
  }
  expect(m.send).not.toHaveBeenCalled();
});

it("the team page no longer has its own invite form", async () => {
  const actions = await import("@/app/(interno)/mi-area/invitaciones-actions");
  expect("inviteTeamMember" in actions).toBe(false);
});
