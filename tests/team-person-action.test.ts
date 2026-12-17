import { beforeEach, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({ rpc: vi.fn(), revalidate: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({
    state: "approved",
    orgId: "o",
    client: { rpc: m.rpc },
  }),
}));
import { createTeamPerson } from "@/app/(interno)/mi-area/invitaciones-actions";
import { InviteByEmail } from "@/components/team-invitations";

const T = "11111111-1111-4111-8111-111111111111";
const P = "22222222-2222-4222-8222-222222222222";
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
beforeEach(() => {
  m.rpc.mockReset();
  m.revalidate.mockReset();
});

it("forwards name, email and the team to create_team_person and returns the new person", async () => {
  m.rpc.mockResolvedValue({ data: P, error: null });
  const r = await createTeamPerson(
    { message: "" },
    form({
      team: T,
      firstName: " Lucía ",
      lastName: "Prueba",
      email: "l@example.invalid",
    }),
  );
  expect(m.rpc).toHaveBeenCalledWith("create_team_person", {
    p_org: "o",
    p_team: T,
    p_first: "Lucía",
    p_last: "Prueba",
    p_email: "l@example.invalid",
    p_allow_duplicate: false,
  });
  expect(r).toMatchObject({ ok: true, personId: P });
  expect(m.revalidate).toHaveBeenCalledWith("/mi-area/equipo");
});

it("«Crear de todos modos» is the only way to send allow_duplicate", async () => {
  m.rpc.mockResolvedValue({ data: P, error: null });
  await createTeamPerson(
    { message: "" },
    form({ team: T, firstName: "A", lastName: "B", allowDuplicate: "on" }),
  );
  expect(m.rpc).toHaveBeenCalledWith(
    "create_team_person",
    expect.objectContaining({ p_allow_duplicate: true, p_email: null }),
  );
});

it("a duplicate answer asks for confirmation instead of failing silently; any other refusal is generic and creates nothing", async () => {
  m.rpc.mockResolvedValue({
    data: null,
    error: { code: "CU501", message: "Duplicate" },
  });
  const dup = await createTeamPerson(
    { message: "" },
    form({ team: T, firstName: "A", lastName: "B" }),
  );
  expect(dup.ok).toBeFalsy();
  expect(dup).toMatchObject({ duplicate: true });
  m.rpc.mockResolvedValue({
    data: null,
    error: { code: "42501", message: "Forbidden" },
  });
  const no = await createTeamPerson(
    { message: "" },
    form({ team: T, firstName: "A", lastName: "B" }),
  );
  expect(no.ok).toBeFalsy();
  expect(no).not.toHaveProperty("duplicate", true);
  expect(m.revalidate).not.toHaveBeenCalled();
});

it("invalid input never reaches the database", async () => {
  for (const bad of <Record<string, string>[]>[
    { team: "x", firstName: "A", lastName: "B" },
    { team: T, firstName: "", lastName: "B" },
    { team: T, firstName: "A", lastName: "  " },
    { team: T, firstName: "A", lastName: "B", email: "no-es-correo" },
  ])
    await createTeamPerson({ message: "" }, form(bad));
  expect(m.rpc).not.toHaveBeenCalled();
});

it("the team panel offers «¿No está en la lista?» with names and email, and still never Pastor or Responsable", () => {
  const html = renderToStaticMarkup(
    createElement(InviteByEmail, {
      team: T,
      teamName: "Música",
      roster: [{ id: P, name: "Ana Prueba" }],
    }),
  );
  expect(html).toContain("¿No está en la lista?");
  expect(html).toContain('name="firstName"');
  expect(html).toContain('name="lastName"');
  expect(html).not.toContain("Pastor");
  expect(html).not.toContain("Responsable de");
});

it("the person form is offered even when the roster is empty", () => {
  const html = renderToStaticMarkup(
    createElement(InviteByEmail, {
      team: T,
      teamName: "Música",
      roster: [],
    }),
  );
  expect(html).toContain('name="firstName"');
});

it("says why nobody can be invited when the whole list has an account", () => {
  const html = renderToStaticMarkup(
    createElement(InviteByEmail, {
      team: T,
      teamName: "Música",
      roster: [{ id: P, name: "Ana Prueba" }],
      invitable: [],
    }),
  );
  expect(html).toContain("Nadie del equipo queda sin cuenta o invitación.");
  // No list is drawn, so nothing may refer to one.
  expect(html).not.toContain("en la lista");
  expect(html).not.toContain("¿No está");
  expect(html).toContain("Agregar a alguien nuevo");
});
