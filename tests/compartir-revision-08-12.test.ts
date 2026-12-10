// Share page review 08/12/2026 (owner approved, 4 points): the subtitle shows
// the state of the meeting, the locked toggle says «Fijo», the «only published»
// notice appears once, and people who cannot share go to the program.
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  nav: vi.fn(),
  rpc: vi.fn(),
  tables: {} as Record<string, unknown>,
  selects: [] as string[],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/lib/meeting-nav", async (original) => ({
  ...(await original<typeof import("@/lib/meeting-nav")>()),
  loadMeetingNav: m.nav,
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  unstable_rethrow: () => {},
}));
import Page from "../src/app/(interno)/cronograma/[id]/compartir/page";

const ID = "11111111-1111-4111-8111-111111111111";
function from(table: string) {
  const query = {
    select(columns: string) {
      m.selects.push(`${table}:${columns}`);
      return query;
    },
    eq: () => query,
    not: () => query,
    order: () => query,
    limit: () => query,
    maybeSingle: async () => ({ data: m.tables[table] ?? null, error: null }),
    then(resolve: (v: unknown) => unknown) {
      return Promise.resolve({ data: m.tables[table] ?? [], error: null }).then(
        resolve,
      );
    },
  };
  return query;
}
const nav = (over: Record<string, unknown> = {}) => ({
  kind: "loaded",
  data: {
    title: "Domingo 8/11",
    date: "2029-11-08",
    time: "10:00",
    status: "published",
    published: true,
    canPlan: true,
    canEdit: true,
    canShare: true,
    canStaff: false,
    teams: [],
    liveRunning: false,
    ...over,
  },
});
const meeting = (draft: string | null) => ({
  id: ID,
  title: "Domingo 8/11",
  status: "published",
  published_revision_id: "rev-pub",
  draft_revision_id: draft,
});
const render = async () =>
  renderToStaticMarkup(await Page({ params: Promise.resolve({ id: ID }) }));
beforeEach(() => {
  vi.resetAllMocks();
  m.selects = [];
  m.tables = {
    meetings: meeting("rev-draft"),
    meeting_revisions: {
      id: "rev-pub",
      revision: 4,
      title: "Domingo 8/11",
      scheduled_start: "2029-11-08T13:00:00Z",
      timezone: "America/Argentina/Buenos_Aires",
      local_date: "2029-11-08",
      published_at: "2029-11-07T21:00:00Z",
      meeting_type_id: null,
    },
    meeting_blocks: [],
    organizations: { name: "Iglesia Ficticia" },
  };
  m.rpc.mockResolvedValue({ data: true, error: null });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc, from },
  });
  m.nav.mockResolvedValue(nav());
});

describe("1. the subtitle shows the same state as the meeting heading", () => {
  it("says «En curso» while the live session runs", async () => {
    m.nav.mockResolvedValue(nav({ liveRunning: true }));
    const html = await render();
    expect(html).toContain("Domingo 8/11 · En curso");
    expect(html).not.toContain("Publicada");
  });
  it("says «Publicada» when nothing runs and «Finalizada» when it is over", async () => {
    expect(await render()).toContain("Domingo 8/11 · Publicada");
    m.nav.mockResolvedValue(nav({ status: "finished" }));
    expect(await render()).toContain("Domingo 8/11 · Finalizada");
  });
  it("does not hardcode the label in the page", () => {
    const source = readFileSync(
      "src/app/(interno)/cronograma/[id]/compartir/page.tsx",
      "utf8",
    );
    expect(source).not.toContain("Publicada");
    expect(source).toContain("meetingState");
  });
});

describe("2. the locked toggle says «Fijo» and fits on one line", () => {
  // Since 09/12/2026 the PDF starts on «Público», so the team options (and the
  // locked label) only render after choosing «Equipo»; check the source.
  it("shows «Nombre del bloque» with a short «Fijo»", () => {
    const source = readFileSync(
      "src/components/share-program/share-program.tsx",
      "utf8",
    );
    expect(source).toContain("{locked(group, key) && <small> · Fijo</small>}");
    expect(source).not.toContain("siempre visible");
  });
});

describe("3. «only the published version» is said once, near the top", () => {
  it("drops the line above the preview button, with a draft", async () => {
    const html = await render();
    expect(html).not.toContain("Solo programa publicado.");
    expect(html.match(/solo la versión publicada/g)).toHaveLength(1);
    expect(html).toContain("Hay cambios sin publicar.");
  });
  it("keeps the information once at the top when there is no draft", async () => {
    m.tables.meetings = meeting(null);
    const html = await render();
    expect(html).not.toContain("Solo programa publicado.");
    expect(html).not.toContain("Hay cambios sin publicar.");
    expect(html.match(/solo la versión publicada/g)).toHaveLength(1);
    expect(html.indexOf("solo la versión publicada")).toBeLessThan(
      html.indexOf("Tipo de PDF"),
    );
  });
});

describe("4. who sees the meeting but cannot share goes to the program", () => {
  it("redirects to /ver without reading the program", async () => {
    m.nav.mockResolvedValue(nav({ canShare: false }));
    await expect(render()).rejects.toThrow(`REDIRECT /cronograma/${ID}/ver`);
    expect(m.selects).toEqual([]);
  });
  it("is still not found when the meeting is not visible, whoever asks", async () => {
    m.nav.mockResolvedValue({ kind: "not-found" });
    m.rpc.mockResolvedValue({ data: false, error: null });
    await expect(render()).rejects.toThrow("NOT_FOUND");
    m.rpc.mockResolvedValue({ data: true, error: null });
    m.tables.meetings = null;
    await expect(render()).rejects.toThrow("NOT_FOUND");
  });
  it("is not found either when the nav read fails and sharing is denied", async () => {
    m.nav.mockResolvedValue({ kind: "failure" });
    m.rpc.mockResolvedValue({ data: false, error: null });
    await expect(render()).rejects.toThrow("NOT_FOUND");
  });
});
