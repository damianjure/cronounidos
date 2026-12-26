// External UX audit (14/12/2026): F02B and F04, through the rendered screens.
import { createElement as h, createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ failBases: false }));
vi.mock("@/app/(interno)/cronograma/nueva/preview-actions", () => ({
  creationPreview: vi.fn(),
  meetingsOnDay: vi.fn(),
}));
vi.mock("server-only", () => ({}));
const query = (table: string) => {
  const chain: Record<string, unknown> = {
    then: (done: (v: unknown) => unknown) =>
      done(
        table === "meeting_bases" && m.failBases
          ? { data: null, error: { message: "nope" } }
          : { data: [], error: null },
      ),
  };
  for (const name of [
    "select",
    "eq",
    "neq",
    "is",
    "lte",
    "gt",
    "order",
    "limit",
  ])
    chain[name] = () => chain;
  return chain;
};
vi.mock("@/lib/editor/server", () => ({
  canEditMeetings: async () => true,
  editorContext: async () => ({ orgId: "o", client: { from: query } }),
  managesTemplates: async () => true,
  loadCatalog: async () => ({ meetingTypes: [], series: [] }),
  EditorPermissionDeniedError: class extends Error {},
}));
vi.mock("@/lib/rehearsal-meeting", () => ({
  loadMyResponsibleTeams: async () => [],
  loadActiveTeams: async () => [],
}));
vi.mock("@/app/(interno)/cronograma/actions", () => ({
  createMeeting: vi.fn(),
  baseAnswerSummary: vi.fn(),
  worshipDayOffer: vi.fn(),
}));
vi.mock("@/lib/rehearsal-actions", () => ({ createTeamRehearsal: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(),
  useRouter: () => ({ refresh: vi.fn() }),
}));
import NewMeeting from "@/app/(interno)/cronograma/nueva/page";
import { DuplicateSheet } from "@/components/editor/duplicate-sheet";

const page = async () =>
  renderToStaticMarkup(await NewMeeting({ searchParams: Promise.resolve({}) }));

beforeEach(() => {
  m.failBases = false;
});

describe("F02B: usual meetings that could not be read", () => {
  it("says so and offers to retry where the selector goes", async () => {
    m.failBases = true;
    const html = await page();
    expect(html).toContain("No se pudieron cargar las reuniones habituales.");
    expect(html).toContain(">Reintentar</button>");
    expect(html).not.toContain("No hay reuniones habituales cargadas.");
    expect(html.indexOf("reuniones habituales.")).toBeLessThan(
      html.indexOf("En blanco"),
    );
  });

  it("keeps the empty state when the read worked", async () => {
    const html = await page();
    expect(html).toContain("No hay reuniones habituales cargadas.");
    expect(html).not.toContain("Reintentar");
  });
});

describe("F04: duplicating a meeting", () => {
  const sheet = () =>
    renderToStaticMarkup(
      h(DuplicateSheet, {
        dialogRef: createRef<HTMLDialogElement>(),
        title: "Reunión ficticia",
        date: "2031-03-02",
        startLocalTime: "19:30",
        busy: false,
        onDuplicate: async () => null,
      }),
    );

  it("asks for the time, starting from the source's", () => {
    expect(sheet()).toMatch(
      /<input type="time"[^>]*name="startLocalTime"[^>]*value="19:30"/,
    );
  });

  it("says what «Responsables» copies", () => {
    expect(sheet()).toContain("Quién está a cargo de cada actividad y puesto.");
  });
});
