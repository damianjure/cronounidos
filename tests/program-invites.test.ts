import { beforeEach, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({ rpc: vi.fn(), send: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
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
  canInviteProgramAccess,
  parseAccess,
} from "@/lib/program-invites";
import { ProgramInvitations } from "@/components/program-invitations";
import { inviteProgramAccess } from "@/app/(interno)/personas/invitaciones-actions";

const P = "11111111-1111-4111-8111-111111111111";
const M = "22222222-2222-4222-8222-222222222222";
const person = "33333333-3333-4333-8333-333333333333";
const teams = [
  { id: P, name: "Programa", active: true, area_key: "program" },
  { id: M, name: "Música", active: true, area_key: "music" },
  { id: "x", name: "Vieja", active: false, area_key: null },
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

it("offers Pastor, Integrante of any active team and Responsable of every team except Programa", () => {
  expect(accessOptions(teams).map((o) => o.label)).toEqual([
    "Pastor",
    "Integrante de Programa",
    "Integrante de Música",
    "Responsable de Música",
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
  expect(html).toContain("Responsable de Música");
  expect(html).toContain("Ana Prueba");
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
