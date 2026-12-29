import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import type { Catalog } from "@/lib/editor/model";

const m = vi.hoisted(() => ({ access: vi.fn(), props: vi.fn() }));
const { TYPE, MESSAGE, PREACHER } = vi.hoisted(() => ({
  TYPE: "50000000-0000-4000-8000-000000000001",
  MESSAGE: "50000000-0000-4000-8000-000000000002",
  PREACHER: "50000000-0000-4000-8000-000000000003",
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({
  accessContext: m.access,
  requireAccess: m.access,
}));
vi.mock("@/components/meeting/meeting-nav", () => ({ MeetingNav: () => null }));
vi.mock("@/components/meeting/programa-team-content", () => ({
  ProgramaTeamContent: () => null,
  loadTeamContentRows: async () => [],
}));
vi.mock("@/app/(interno)/cronograma/[id]/actions", () => ({
  addParallelProgram: vi.fn(),
}));
vi.mock("@/components/editor/meeting-editor", () => ({
  MeetingEditor: (props: {
    canPublish: boolean;
    userId: string | null;
    headerNotes?: import("react").ReactNode;
  }) => {
    m.props(props);
    return h("p", null, `canPublish=${props.canPublish}`, props.headerNotes);
  },
}));
vi.mock("@/lib/editor/server", async (original) => ({
  ...(await original<typeof import("@/lib/editor/server")>()),
  loadSnapshot: vi.fn(async () => ({
    meetingId: "m",
    metadata: { date: "2026-11-22" },
  })),
  loadCatalog: vi.fn(async () => ({
    blockTypes: [{ id: TYPE, name: "Mensaje", fieldSchema: [] }],
    messages: [{ id: MESSAGE, name: "Mensaje ficticio" }],
  })),
}));
vi.mock("@/lib/editor/last-minutes", () => ({
  loadLastSeconds: async () => new Map([[TYPE, 2100]]),
}));
import { EditorContent as Editor } from "../src/app/(interno)/cronograma/[id]/editor-content";

const session = (publish: { data: unknown; error: unknown }) => {
  const rpc = vi.fn(async (name: string) => {
    if (name === "can_publish_meetings") return publish;
    if (name === "parallel_programs")
      return { data: null, error: { message: "Forbidden" } };
    if (name === "message_preachers")
      return {
        data: [
          {
            messageId: MESSAGE,
            hidden: false,
            personId: PREACHER,
            name: "Ana Ficticia",
          },
        ],
        error: null,
      };
    return { data: true, error: null };
  });
  const query = {
    select: () => query,
    gte: async () => ({ data: [], error: null }),
    eq: () => query,
    maybeSingle: async () => ({ data: null, error: null }),
  };
  m.access.mockResolvedValue({
    state: "approved",
    user: { id: "user-1" },
    orgId: "org",
    client: { rpc, from: () => query },
  });
};
const render = async (query: Record<string, string> = {}) =>
  renderToStaticMarkup(
    await Editor({
      id: "11111111-1111-4111-8111-111111111111",
      query,
    }),
  );

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

it("offers publishing to who the database says can publish", async () => {
  session({ data: true, error: null });
  expect(await render()).toContain("canPublish=true");
});
it("keeps the editor usable with publishing disabled when the permission lookup fails", async () => {
  session({
    data: null,
    error: { code: "42883", message: "missing function" },
  });
  expect(await render()).toContain("canPublish=false");
});

it("keeps the editor usable with publishing disabled when the lookup is rejected", async () => {
  const rpc = vi.fn(async (name: string) => {
    if (name === "can_publish_meetings") throw new Error("offline");
    return { data: true, error: null };
  });
  const query = {
    select: () => query,
    gte: async () => ({ data: [], error: null }),
    eq: () => query,
    maybeSingle: async () => ({ data: null, error: null }),
  };
  m.access.mockResolvedValue({
    state: "approved",
    user: { id: "user-1" },
    orgId: "org",
    client: { rpc, from: () => query },
  });
  expect(await render()).toContain("canPublish=false");
});

// The local copy of unsaved changes is keyed by person.
it("hands the signed-in person's id to the editor", async () => {
  session({ data: true, error: null });
  await render();
  expect(m.props).toHaveBeenCalledWith(
    expect.objectContaining({ userId: "user-1" }),
  );
});

// V2 E13 · D5: «Borrador creado» arrives with the redirect that follows the create.
it("announces «Borrador creado» only when arriving from a successful create", async () => {
  session({ data: true, error: null });
  expect(await render({ creada: "1" })).toContain(
    'data-flash-toast="Borrador creado"',
  );
  expect(await render()).not.toContain("data-flash-toast");
});

// V2 E13 · S7: the title and the activities come first; the parallel programs
// are a secondary block under the editor.
it("puts «Programas paralelos» after the editor, not above the title", async () => {
  const rpc = vi.fn(async (name: string) => {
    if (name === "parallel_programs")
      return { data: { programs: [], others: 1 }, error: null };
    return { data: true, error: null };
  });
  const query = {
    select: () => query,
    gte: async () => ({ data: [], error: null }),
    eq: () => query,
    maybeSingle: async () => ({ data: null, error: null }),
  };
  m.access.mockResolvedValue({
    state: "approved",
    user: { id: "user-1" },
    orgId: "org",
    client: { rpc, from: () => query },
  });
  const html = await render();
  const editor = html.indexOf("canPublish=");
  const parallel = html.indexOf('aria-label="Programas paralelos"');
  expect(editor).toBeGreaterThan(-1);
  expect(parallel).toBeGreaterThan(editor);
});

// The link to the public agenda follows what the anonymous reader would get.
const agendaSession = (rows: unknown[], main = true) => {
  session({ data: true, error: null });
  const rpc = vi.fn(async (name: string) => {
    if (name === "parallel_programs")
      return main
        ? { data: { programs: [], others: 0 }, error: null }
        : { data: null, error: { message: "Forbidden" } };
    if (name === "public_agenda") return { data: rows, error: null };
    return { data: true, error: null };
  });
  const query = {
    select: () => query,
    gte: async () => ({ data: [], error: null }),
    eq: () => query,
    maybeSingle: async () => ({ data: null, error: null }),
  };
  m.access.mockResolvedValue({
    state: "approved",
    user: { id: "user-1" },
    orgId: "org",
    client: { rpc, from: () => query },
  });
};

it.each([
  ["a meeting with a public agenda", [{ activity: "Alabanza" }], true, true],
  ["a finished or cancelled meeting", [], true, false],
  ["a parallel program", [], false, null],
])("tells the editor about %s", async (_name, rows, main, expected) => {
  agendaSession(rows, main);
  await render();
  expect(m.props).toHaveBeenCalledWith(
    expect.objectContaining({ publicAgenda: expected }),
  );
});

it("tells the editor how long each type lasted and who preaches", async () => {
  session({ data: true, error: null });
  await render();
  const { catalog } = m.props.mock.calls[0][0] as { catalog: Catalog };
  expect(catalog.blockTypes[0].lastSeconds).toBe(2100);
  expect(catalog.messages[0].preacher).toMatchObject({
    personId: PREACHER,
    name: "Ana Ficticia",
  });
});
