import { beforeEach, expect, it, vi } from "vitest";
import {
  noteFromForm,
  teamChoiceRows,
  teamIdsFromForm,
} from "@/lib/team-request";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const C = "33333333-3333-4333-8333-333333333333";
const info = {
  orgId: "o",
  offered: [A],
  member: [C],
  requested: [B],
  teams: [
    { id: A, name: "Música" },
    { id: B, name: "Media" },
    { id: C, name: "Video" },
  ],
};

it("pre-checks the teams the inviter chose and the ones already requested", () => {
  expect(teamChoiceRows(info)).toEqual([
    { id: A, name: "Música", state: "checked", offered: true },
    {
      id: B,
      name: "Media",
      state: "checked",
      offered: false,
      status: "Esperando respuesta",
    },
    { id: C, name: "Video", state: "member", offered: false },
  ]);
});
it("leaves every other team unchecked", () => {
  expect(
    teamChoiceRows({ ...info, offered: [], requested: [], member: [] }).map(
      (r) => r.state,
    ),
  ).toEqual(["unchecked", "unchecked", "unchecked"]);
});
it("reads only well formed, unique team ids from the form", () => {
  const f = new FormData();
  for (const v of [A, A, "x", "", B, "' or 1=1 --"]) f.append("team", v);
  expect(teamIdsFromForm(f)).toEqual([A, B]);
});
it("an empty form is an empty list, which withdraws every pending request", () => {
  expect(teamIdsFromForm(new FormData())).toEqual([]);
});

const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
vi.mock("@/lib/supabase/server", () => ({
  serverClient: async () => ({ rpc: m.rpc }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
import { requestTeams } from "@/app/completar-perfil/teams-action";

const form = (...ids: string[]) => {
  const f = new FormData();
  ids.forEach((v) => f.append("team", v));
  f.set("orgId", "attacker-org");
  f.set("userId", "attacker");
  return f;
};
beforeEach(() => {
  m.rpc.mockReset();
  m.access.mockResolvedValue({ state: "pending", user: { id: "u1" } });
});
it("asks the database for the caller's own organization and sends only valid team ids", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "my_team_invitation"
      ? { data: { orgId: "org-1" }, error: null }
      : { data: 2, error: null },
  );
  await expect(requestTeams(form(A, "bad", B))).rejects.toThrow(
    "redirect:/completar-perfil?equipos=enviado",
  );
  expect(m.rpc).toHaveBeenCalledWith("submit_my_team_requests", {
    p_org: "org-1",
    p_teams: [A, B],
    p_note: null,
  });
});
it("sends the optional note trimmed, and none when it is blank", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "my_team_invitation"
      ? { data: { orgId: "org-1" }, error: null }
      : { data: 1, error: null },
  );
  const withNote = form(A);
  withNote.set("note", "  Toco la guitarra  ");
  await requestTeams(withNote).catch(() => undefined);
  expect(m.rpc).toHaveBeenCalledWith("submit_my_team_requests", {
    p_org: "org-1",
    p_teams: [A],
    p_note: "Toco la guitarra",
  });
  expect(noteFromForm(withNote)).toBe("Toco la guitarra");
  const blank = form(A);
  blank.set("note", "   ");
  expect(noteFromForm(blank)).toBeNull();
  expect(noteFromForm(form(A))).toBeNull();
  const long = form(A);
  long.set("note", "x".repeat(501));
  expect(noteFromForm(long)).toHaveLength(501);
});
it("never trusts an organization or user sent by the form", async () => {
  m.rpc.mockResolvedValue({ data: { orgId: "org-1" }, error: null });
  await requestTeams(form(A)).catch(() => undefined);
  expect(JSON.stringify(m.rpc.mock.calls)).not.toContain("attacker");
});
it("sends an anonymous visitor to sign in without calling the database", async () => {
  m.access.mockResolvedValue({ state: "anonymous" });
  await expect(requestTeams(form(A))).rejects.toThrow("redirect:/ingresar");
  expect(m.rpc).not.toHaveBeenCalled();
});
it("does nothing when there is no live invitation", async () => {
  m.rpc.mockResolvedValue({ data: null, error: null });
  await expect(requestTeams(form(A))).rejects.toThrow(
    "redirect:/completar-perfil",
  );
  expect(m.rpc).toHaveBeenCalledTimes(1);
});
it("reports a database failure instead of pretending it was sent", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "my_team_invitation"
      ? { data: { orgId: "org-1" }, error: null }
      : { data: null, error: { message: "boom" } },
  );
  await expect(requestTeams(form(A))).rejects.toThrow(
    "redirect:/completar-perfil?equipos=error",
  );
});
it("does not claim a request was sent when the database created none", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "my_team_invitation"
      ? { data: { orgId: "org-1", requested: [] }, error: null }
      : { data: 0, error: null },
  );
  await expect(requestTeams(form(A))).rejects.toThrow(
    "redirect:/completar-perfil?equipos=sin-cambios",
  );
});
it("reports an empty selection as withdrawal, not as a newly sent request", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "my_team_invitation"
      ? { data: { orgId: "org-1", requested: [A] }, error: null }
      : { data: 0, error: null },
  );
  await expect(requestTeams(form())).rejects.toThrow(
    "redirect:/completar-perfil?equipos=retiradas",
  );
});
