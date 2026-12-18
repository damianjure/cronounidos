// «Hay cambios sin publicar.» belongs to who can still edit: a finished or
// cancelled meeting is closed to editing even when it keeps a draft revision.
import { readFileSync } from "node:fs";
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("notFound");
  },
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
import { loadAgenda } from "@/lib/agenda/server";

const rev = "40000000-0000-4000-8000-000000000001";
const draft = "40000000-0000-4000-8000-000000000002";
const mid = "10000000-0000-4000-8000-000000000001";
function q(result: unknown) {
  const o: Record<string, unknown> = {
    then: (r: (v: unknown) => unknown) => r(result),
    maybeSingle: () => Promise.resolve(result),
  };
  for (const k of ["select", "eq", "order", "limit"]) o[k] = () => o;
  return o;
}
const tablesFor = (status: string): Record<string, unknown> => ({
  meetings: {
    data: {
      id: mid,
      title: "Domingo",
      status,
      published_revision_id: rev,
      draft_revision_id: draft,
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
  meeting_blocks: { data: [], error: null },
});
const load = async (status: string, canEdit: boolean) => {
  const tables = tablesFor(status);
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: {
      from: (t: string) => q(tables[t]),
      rpc: (name: string) =>
        Promise.resolve({
          data: name === "can_edit_meetings" ? canEdit : false,
          error: null,
        }),
    },
  });
  return loadAgenda(mid);
};
beforeEach(() => vi.resetAllMocks());

it("an editor of a published meeting with a draft can edit and has unpublished changes", async () => {
  const agenda = await load("published", true);
  expect(agenda.canEdit).toBe(true);
  expect(agenda.hasDraft).toBe(true);
});

it("nobody can edit a finished or cancelled meeting, whatever their permission", async () => {
  for (const status of ["finished", "cancelled"])
    expect((await load(status, true)).canEdit).toBe(false);
});

it("someone without the edit permission neither edits nor sees a draft", async () => {
  const agenda = await load("published", false);
  expect(agenda.canEdit).toBe(false);
  expect(agenda.hasDraft).toBe(false);
});

it("the page shows the notice only to who can still edit", () => {
  const page = readFileSync(
    "src/app/(interno)/cronograma/[id]/ver/consultation.tsx",
    "utf8",
  );
  expect(page).toMatch(
    /agenda\.hasDraft && agenda\.canEdit && \(?\s*<p className="muted">Hay cambios sin publicar\.<\/p>/,
  );
});
