import { expect, it, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { readFileSync } from "node:fs";
import type { SupabaseClient } from "@supabase/supabase-js";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
import { loadTeamRequestInbox } from "../src/lib/team-request-inbox";
import { resolveTeamRequest } from "../src/app/(interno)/team-request-actions";
import { TeamRequestInbox } from "../src/components/team-request-inbox";
const id = "11111111-1111-4111-8111-111111111111";
function client(data: unknown = [], error: unknown = null) {
  const rpc = vi.fn().mockResolvedValue({ data, error });
  return { rpc, db: { rpc } as unknown as SupabaseClient };
}

beforeEach(() => {
  vi.resetAllMocks();
  m.rpc.mockResolvedValue({ error: null });
  m.access.mockResolvedValue({ state: "approved", client: { rpc: m.rpc } });
});
it("uses the scoped name-only RPC for the authorized selected team", async () => {
  const { db, rpc } = client();
  await loadTeamRequestInbox(db, "org", id);
  expect(rpc).toHaveBeenCalledWith("list_team_join_requests", {
    p_org: "org",
    p_team: id,
  });
});
it("admin requests org scope while RPC still enforces caller authority", async () => {
  const { db, rpc } = client();
  await loadTeamRequestInbox(db, "org", null);
  expect(rpc).toHaveBeenCalledWith("list_team_join_requests", {
    p_org: "org",
    p_team: null,
  });
});
it("read failures are errors, never successful empty states", async () => {
  const { db } = client(null, { message: "private" });
  const result = await loadTeamRequestInbox(db, "org", null);
  expect(result.error).toBeTruthy();
});
it.each(["approve", "reject"])(
  "resolves %s using session RPC",
  async (decision) => {
    const f = new FormData();
    f.set("request", id);
    f.set("decision", decision);
    const r = await resolveTeamRequest({}, f);
    expect(m.rpc).toHaveBeenCalledWith("resolve_team_request", {
      p_request: id,
      p_approve: decision === "approve",
    });
    expect(r.success).toBeTruthy();
    expect(m.revalidate).toHaveBeenCalledWith("/administracion");
    expect(m.revalidate).toHaveBeenCalledWith("/mi-area/equipo");
  },
);
it("invalid input cannot accidentally reject a request", async () => {
  const f = new FormData();
  f.set("request", id);
  f.set("decision", "oops");
  expect((await resolveTeamRequest({}, f)).error).toBeTruthy();
  expect(m.rpc).not.toHaveBeenCalled();
});
it("RPC refusal keeps an actionable error", async () => {
  m.rpc.mockResolvedValue({ error: { message: "Not allowed" } });
  const f = new FormData();
  f.set("request", id);
  f.set("decision", "approve");
  expect((await resolveTeamRequest({}, f)).error).toBeTruthy();
  expect(m.revalidate).not.toHaveBeenCalled();
});
it("unapproved session cannot mutate", async () => {
  m.access.mockResolvedValue({ state: "pending" });
  const f = new FormData();
  f.set("request", id);
  f.set("decision", "approve");
  expect((await resolveTeamRequest({}, f)).error).toBeTruthy();
  expect(m.rpc).not.toHaveBeenCalled();
});
it("adds the note of each pending request the caller may read, and a failed note read never blocks the list", async () => {
  const rpc = vi.fn().mockImplementation(async (name: string) =>
    name === "list_team_join_requests"
      ? {
          data: [{ id, personName: "Ana Prueba", teamName: "Música" }],
          error: null,
        }
      : { data: [{ id, note: "Toco la guitarra" }], error: null },
  );
  const ok = await loadTeamRequestInbox(
    { rpc } as unknown as SupabaseClient,
    "org",
    null,
  );
  expect(ok.rows[0].note).toBe("Toco la guitarra");
  expect(rpc).toHaveBeenCalledWith("team_join_request_notes", {
    p_org: "org",
    p_team: null,
  });
  const failing = vi.fn().mockImplementation(async (name: string) =>
    name === "list_team_join_requests"
      ? {
          data: [{ id, personName: "Ana Prueba", teamName: "Música" }],
          error: null,
        }
      : { data: null, error: { message: "x" } },
  );
  const r = await loadTeamRequestInbox(
    { rpc: failing } as unknown as SupabaseClient,
    "org",
    null,
  );
  expect(r.error).toBeNull();
  expect(r.rows[0].note).toBeUndefined();
});
it("shows the note under the request", () => {
  const html = renderToStaticMarkup(
    createElement(TeamRequestInbox, {
      rows: [
        {
          id,
          personName: "Ana Prueba",
          teamName: "Música",
          note: "Toco la guitarra",
        },
      ],
      error: null,
    }),
  );
  expect(html).toContain("Toco la guitarra");
});
it("renders names and independent accessible approve/reject controls", () => {
  const html = renderToStaticMarkup(
    createElement(TeamRequestInbox, {
      rows: [{ id, personName: "Ana Prueba", teamName: "Música" }],
      error: null,
    }),
  );
  expect(html).toContain("Ana Prueba");
  expect(html).toContain("Música");
  expect(html).toContain("Aprobar");
  expect(html).toContain("Rechazar");
});
it("distinguishes empty and failed reads", () => {
  expect(
    renderToStaticMarkup(
      createElement(TeamRequestInbox, { rows: [], error: null }),
    ),
  ).toContain("No hay solicitudes pendientes");
  const html = renderToStaticMarkup(
    createElement(TeamRequestInbox, {
      rows: [],
      error: "No se pudieron cargar las solicitudes.",
    }),
  );
  expect(html).toContain('role="alert"');
  expect(html).not.toContain("No hay solicitudes pendientes");
});
it("wires the inbox to both authorized pages", () => {
  const equipo = readFileSync(
    "src/app/(interno)/mi-area/equipo/page.tsx",
    "utf8",
  );
  expect(equipo).toContain("loadTeamRequestInbox");
  expect(equipo).toContain("<TeamRequestInbox");
  // «Por aprobar» of «Personas y equipos» is the Admin's inbox.
  expect(readFileSync("src/lib/por-aprobar.ts", "utf8")).toContain(
    "loadTeamRequestInbox",
  );
  expect(
    readFileSync("src/components/personas/por-aprobar.tsx", "utf8"),
  ).toContain("<TeamRequestInbox");
});
it("maps joined person and team names", async () => {
  const { db } = client([
    {
      id,
      personName: "Ana Prueba",
      teamName: "Música",
    },
  ]);
  expect((await loadTeamRequestInbox(db, "org", null)).rows).toEqual([
    { id, personName: "Ana Prueba", teamName: "Música" },
  ]);
});
it("missing related names fail explicitly instead of hiding pending requests", async () => {
  const { db } = client([{ id, people: null, teams: { name: "Música" } }]);
  expect((await loadTeamRequestInbox(db, "org", null)).error).toBeTruthy();
});
it("request transport rejection displays a recoverable error", async () => {
  const { db, rpc } = client();
  rpc.mockRejectedValue(new Error("network"));
  expect((await loadTeamRequestInbox(db, "org", null)).error).toBeTruthy();
});
it("action transport rejection never claims success", async () => {
  m.rpc.mockRejectedValue(new Error("network"));
  const f = new FormData();
  f.set("request", id);
  f.set("decision", "reject");
  const state = await resolveTeamRequest({}, f);
  expect(state.error).toBeTruthy();
  expect(state.success).toBeUndefined();
});
