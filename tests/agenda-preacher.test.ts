import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ access: vi.fn(), rows: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("notFound");
  },
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
import { withCode } from "./helpers/db-error-variants";
import { loadAgenda } from "@/lib/agenda/server";

const WITNESS = "TESTIGO-PREDICADOR";
const msg = "30000000-0000-4000-8000-000000000001";
const rev = "40000000-0000-4000-8000-000000000001";
const mid = "10000000-0000-4000-8000-000000000001";
const person = "50000000-0000-4000-8000-000000000001";
function q(result: unknown) {
  const o: Record<string, unknown> = {
    then: (r: (v: unknown) => unknown) => r(result),
    maybeSingle: () => Promise.resolve(result),
  };
  for (const k of ["select", "eq", "order", "limit"]) o[k] = () => o;
  return o;
}
const tables: Record<string, unknown> = {
  meetings: {
    data: {
      id: mid,
      title: "Domingo",
      status: "published",
      published_revision_id: rev,
      draft_revision_id: null,
    },
    error: null,
  },
  profiles: { data: null, error: null },
  meeting_revisions: {
    data: {
      id: rev,
      title: "Domingo",
      scheduled_start: "2029-12-09T13:30:00+00:00",
      timezone: "America/Argentina/Buenos_Aires",
      local_date: "2029-12-09",
    },
    error: null,
  },
  meeting_blocks: {
    data: [
      {
        id: "b1",
        client_key: "k1",
        name: "Mensaje",
        duration_seconds: 1800,
        kind: "activity",
        field_schema_snapshot: [],
        block_guests: [],
        teams: null,
        block_details: { notes: null, custom_fields_json: {} },
        block_songs: [],
        block_announcements: [],
        block_messages: [
          { sort_order: 0, messages: { id: msg, title: "Fe y obras" } },
        ],
        resource_links: [],
        block_assignment_links: [],
        block_subactivities: [],
      },
    ],
    error: null,
  },
};
beforeEach(() => {
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: {
      from: (t: string) => q(tables[t]),
      rpc: (name: string) =>
        Promise.resolve(
          name === "message_preachers"
            ? m.rows()
            : {
                data: name === "get_agenda_relevance" ? [] : false,
                error: null,
              },
        ),
    },
  });
});
const rendered = async () => JSON.stringify(await loadAgenda(mid));

it("quien está autorizado ve «Predicador: nombre» en la agenda", async () => {
  m.rows.mockReturnValue({
    data: [{ messageId: msg, hidden: true, personId: person, name: WITNESS }],
    error: null,
  });
  expect(await rendered()).toContain(`Predicador: ${WITNESS}`);
});
it("quien no puede ver el nombre oculto recibe solo «Predicador»", async () => {
  m.rows.mockReturnValue({
    data: [{ messageId: msg, hidden: true, personId: null, name: null }],
    error: null,
  });
  const out = await rendered();
  expect(out).not.toContain(WITNESS);
  expect(out).toContain('"text":"Predicador"');
});
it("si no se puede leer al predicador, la agenda sigue sin nombre", async () => {
  m.rows.mockReturnValue({ data: null, error: { message: "x" } });
  const out = await rendered();
  expect(out).not.toContain(WITNESS);
  expect(out).toContain("Fe y obras");
});

// 04/12/2026: the draft of a team meeting is visible to that team, but the
// relevance function refuses drafts to whoever does not plan.
function asTeamMember(published: string | null, message: string) {
  const meetings = {
    data: {
      ...(tables.meetings as { data: object }).data,
      published_revision_id: published,
      draft_revision_id: published ? null : rev,
      status: published ? "published" : "draft",
    },
    error: null,
  };
  const local: Record<string, unknown> = {
    ...tables,
    meetings,
    profiles: { data: { person_id: person }, error: null },
    team_memberships: { data: [], error: null },
  };
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: {
      from: (t: string) => q(local[t]),
      rpc: (name: string) =>
        Promise.resolve(
          name === "get_agenda_relevance"
            ? { data: null, error: withCode(message) }
            : name === "message_preachers"
              ? { data: [], error: null }
              : { data: false, error: null },
        ),
    },
  });
}

it("opens a draft without «mine» when relevance is refused", async () => {
  asTeamMember(null, "Forbidden");
  const agenda = await loadAgenda(mid);
  expect(agenda.blocks).toHaveLength(1);
  expect(agenda.viewer).toBeNull();
});

it("still fails on any other relevance error", async () => {
  asTeamMember(null, "timeout");
  await expect(loadAgenda(mid)).rejects.toThrow("actividades son tuyas");
  asTeamMember(rev, "Forbidden");
  await expect(loadAgenda(mid)).rejects.toThrow("actividades son tuyas");
});
