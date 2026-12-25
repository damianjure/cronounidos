import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  songs: [] as unknown[],
  tables: {} as Record<string, unknown>,
  selects: [] as string[],
  filters: [] as string[],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("404");
  }),
}));
import Page from "../src/app/(interno)/cronograma/[id]/compartir/page";
import { loadShareProgram } from "@/lib/share-program/server";
import { ProgramPreview } from "@/components/share-program/program-preview";
import {
  defaultTeamOptions,
  publicDocument,
  teamDocument,
} from "@/lib/share-program/model";

const ID = "11111111-1111-4111-8111-111111111111";
// Chainable stand-in for the Supabase query builder: records what is selected
// and filtered, and resolves to the table's canned result.
function from(table: string) {
  const query = {
    select(columns: string) {
      m.selects.push(`${table}:${columns}`);
      return query;
    },
    eq(column: string, value: unknown) {
      m.filters.push(`${table}.${column}=${value}`);
      return query;
    },
    not(column: string, op: string, value: unknown) {
      m.filters.push(`${table}.${column} ${op} not ${value}`);
      return query;
    },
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
const meeting = {
  id: ID,
  title: "Domingo 8/11",
  status: "published",
  published_revision_id: "rev-pub",
  draft_revision_id: "rev-draft",
};
beforeEach(() => {
  vi.clearAllMocks();
  m.selects = [];
  m.filters = [];
  m.tables = {
    meetings: meeting,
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
    meeting_blocks: [
      {
        client_key: "a",
        name: "Ensayo",
        duration_seconds: 1800,
        kind: "activity",
        visibility: "internal",
        block_guests: [],
        published_block_people: [
          { sort_order: 1, person_name: "Ana Ficticia", role_name: "Sonido" },
        ],
        block_subactivities: [],
        block_songs: [
          { sort_order: 0, songs: { title: "Cargada en la actividad" } },
        ],
      },
    ],
    organizations: { name: "Iglesia Ficticia" },
  };
  m.rpc.mockImplementation(async (name: string) => ({
    data: name === "get_program_songs" ? m.songs : true,
    error: null,
  }));
  m.songs = [];
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc, from },
  });
});

describe("server permission and published-only loading", () => {
  it("requires the share permission (editors and Responsables) checked in the database", async () => {
    m.rpc.mockResolvedValue({ data: false, error: null });
    await expect(loadShareProgram(ID)).rejects.toThrow("404");
    expect(m.rpc).toHaveBeenCalledWith("can_share_program", { p_org: "org" });
    expect(m.selects).toEqual([]);
  });
  it("fails closed when the permission check errors", async () => {
    m.rpc.mockResolvedValue({ data: null, error: { message: "x" } });
    await expect(loadShareProgram(ID)).rejects.toThrow(
      "No se pudo comprobar el permiso para compartir.",
    );
    expect(m.selects).toEqual([]);
  });
  it("is not available to someone not yet approved", async () => {
    m.access.mockResolvedValue({ state: "pending" });
    await expect(loadShareProgram(ID)).rejects.toThrow("404");
  });
  it("reads only the published revision, never the draft", async () => {
    const state = await loadShareProgram(ID);
    expect(state.kind).toBe("ready");
    expect(m.filters).toContain("meeting_revisions.id=rev-pub");
    expect(m.filters).toContain("meeting_revisions.published_at is not null");
    expect(m.filters).toContain("meeting_blocks.revision_id=rev-pub");
    expect(m.filters.join()).not.toContain("rev-draft");
    if (state.kind === "ready") {
      expect(state.hasDraft).toBe(true);
      expect(state.program.blocks[0].people).toEqual([
        { name: "Ana Ficticia", role: "Sonido" },
      ]);
    }
  });
  it("shows the songs Música shared, not the ones loaded in the activity", async () => {
    const titles = async () => {
      const state = await loadShareProgram(ID);
      return state.kind === "ready" ? state.program.blocks[0].songs : null;
    };
    expect(await titles()).toEqual(["Cargada en la actividad"]);
    m.songs = [
      { blockKey: "a", shared: true, songs: [{ title: "Del Setlist" }] },
    ];
    expect(await titles()).toEqual(["Del Setlist"]);
  });
  it("never asks the database for notes, indications, contacts or feedback", async () => {
    await loadShareProgram(ID);
    const selected = m.selects.join("\n");
    for (const column of [
      "notes",
      "block_details",
      "custom_fields",
      "phone",
      "email",
      "feedback",
      "indication",
    ])
      expect(selected).not.toContain(column);
  });
  it("offers nothing without a published version, or for a cancelled meeting", async () => {
    m.tables.meetings = { ...meeting, published_revision_id: null };
    expect(await loadShareProgram(ID)).toEqual({
      kind: "unpublished",
      title: "Domingo 8/11",
    });
    expect(m.selects.some((s) => s.startsWith("meeting_blocks"))).toBe(false);
    const html = renderToStaticMarkup(
      await Page({ params: Promise.resolve({ id: ID }) }),
    );
    expect(html).toContain("todavía no tiene una versión publicada");
    expect(html).not.toContain("Ver vista previa");
    m.tables.meetings = { ...meeting, status: "cancelled" };
    expect((await loadShareProgram(ID)).kind).toBe("cancelled");
  });
});

describe("configuration and preview", () => {
  it("opens with the A57 team preset and the blocks group expanded", async () => {
    const html = renderToStaticMarkup(
      await Page({ params: Promise.resolve({ id: ID }) }),
    );
    expect(html).toContain("Compartir programa");
    expect(html).toContain("Tipo de PDF");
    expect(html).toContain(
      "Hay cambios sin publicar. El PDF usa solo la versión publicada.",
    );
    expect(html).toContain("Ver vista previa");
  });
  it("opens on «Público» and offers PDF, link and WhatsApp on one screen", async () => {
    const html = renderToStaticMarkup(
      await Page({ params: Promise.resolve({ id: ID }) }),
    );
    expect(html).toMatch(
      /name="kind" checked=""[^>]*\/><span><strong>Público<\/strong>/,
    );
    expect(html).not.toMatch(
      /name="kind" checked=""[^>]*\/><span><strong>Equipo/,
    );
    expect(html).toContain("Copiar enlace");
    expect(html).toContain("Compartir por WhatsApp");
    expect(html.match(/Ver vista previa/g)).toHaveLength(1);
  });
  it("keeps the share permission on the page: no permission, no screen", async () => {
    m.rpc.mockResolvedValue({ data: false, error: null });
    await expect(
      Page({ params: Promise.resolve({ id: ID }) }),
    ).rejects.toThrow();
  });
  it("previews the team document with its internal mark", async () => {
    const state = await loadShareProgram(ID);
    if (state.kind !== "ready") throw new Error("expected ready");
    const doc = teamDocument(
      state.program,
      defaultTeamOptions("Domingo 8/11"),
      {
        generatedAt: new Date("2029-11-08T12:00:00Z"),
      },
    );
    const html = renderToStaticMarkup(
      createElement(ProgramPreview, { doc, logoSrc: "/icons/icon-192.png" }),
    );
    expect(html).toContain("<h2>Domingo 8/11</h2>");
    expect(html).toContain("Ana Ficticia · Sonido");
    expect(html).toContain("Generado el 08/11/2029 09:00 · Uso interno");
  });
  it("previews the public document without internal blocks", async () => {
    const state = await loadShareProgram(ID);
    if (state.kind !== "ready") throw new Error("expected ready");
    const html = renderToStaticMarkup(
      createElement(ProgramPreview, {
        doc: publicDocument(state.program),
        logoSrc: "/icons/icon-192.png",
      }),
    );
    expect(html).not.toContain("Ensayo");
    expect(html).not.toContain("Ana Ficticia");
    expect(html).toContain(
      "El programa publicado no tiene actividades públicas.",
    );
  });
});
