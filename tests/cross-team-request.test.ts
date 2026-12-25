import { beforeEach, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  revalidate: vi.fn(),
  state: undefined as { error: string; reasons: string[] } | undefined,
}));
vi.mock("react", async (original) => {
  const react = await original<typeof import("react")>();
  return {
    ...react,
    useActionState: (...args: Parameters<typeof react.useActionState>) => {
      const real = react.useActionState(...args);
      return m.state ? [m.state, real[1], real[2]] : real;
    },
  };
});
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
import { requestTeamForPerson } from "@/app/(interno)/cross-team-actions";
import { CrossTeamRequest } from "@/components/cross-team-request";

const P = "11111111-1111-4111-8111-111111111111";
const T = "22222222-2222-4222-8222-222222222222";
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
beforeEach(() => {
  vi.resetAllMocks();
  m.state = undefined;
  m.rpc.mockResolvedValue({ data: "req", error: null });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org-1",
    client: { rpc: m.rpc },
  });
});

it("asks the database to request the team for the person, with the trimmed note, and says the answer is not immediate", async () => {
  const r = await requestTeamForPerson(
    {},
    form({ person: P, team: T, note: "  Canta bien " }),
  );
  expect(m.rpc).toHaveBeenCalledWith("request_team_for_person", {
    p_org: "org-1",
    p_person: P,
    p_team: T,
    p_note: "Canta bien",
  });
  expect(r.success).toMatch(/enviado al Responsable/);
  expect(r.success).not.toMatch(/ya está|tiene acceso/i);
  expect(m.revalidate).toHaveBeenCalledWith("/mi-area/equipo");
});
it("sends no note when it is blank and ignores an organization sent by the form", async () => {
  await requestTeamForPerson(
    {},
    form({ person: P, team: T, note: "  ", org: "attacker" }),
  );
  expect(m.rpc).toHaveBeenCalledWith("request_team_for_person", {
    p_org: "org-1",
    p_person: P,
    p_team: T,
    p_note: null,
  });
});
it("rejects malformed ids without calling the database, and an unapproved session cannot ask", async () => {
  expect(
    (await requestTeamForPerson({}, form({ person: "x", team: T }))).error,
  ).toBeTruthy();
  expect(m.rpc).not.toHaveBeenCalled();
  m.access.mockResolvedValue({ state: "pending" });
  expect(
    (await requestTeamForPerson({}, form({ person: P, team: T }))).error,
  ).toBeTruthy();
  expect(m.rpc).not.toHaveBeenCalled();
});
it("a refusal keeps an actionable error", async () => {
  m.rpc.mockResolvedValue({
    data: null,
    error: { message: "Already in the team" },
  });
  const r = await requestTeamForPerson({}, form({ person: P, team: T }));
  expect(r.error).toBeTruthy();
  expect(r.reasons).toHaveLength(4);
  expect(m.revalidate).not.toHaveBeenCalled();
});
it("lists every possible cause under the refusal", () => {
  m.state = {
    error: "No se envió. Puede que:",
    reasons: ["Causa A", "Causa B"],
  };
  const html = renderToStaticMarkup(
    createElement(CrossTeamRequest, {
      people: [{ id: P, name: "Ana Prueba" }],
      teams: [{ id: T, name: "Voces" }],
    }),
  );
  expect(html).toContain("<li>Causa A</li><li>Causa B</li>");
});
it("renders the form with people, other teams and an optional note; nothing without people or teams", () => {
  const html = renderToStaticMarkup(
    createElement(CrossTeamRequest, {
      people: [{ id: P, name: "Ana Prueba" }],
      teams: [{ id: T, name: "Voces" }],
    }),
  );
  expect(html).toContain("Ana Prueba");
  expect(html).toContain("Voces");
  expect(html).toContain('name="note"');
  expect(html).toContain('maxLength="500"');
  expect(
    renderToStaticMarkup(
      createElement(CrossTeamRequest, { people: [], teams: [] }),
    ),
  ).toBe("");
});
