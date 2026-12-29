import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/lib/log", () => ({ logEvent: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ notFound: vi.fn(), redirect: vi.fn() }));
vi.mock("@/app/(interno)/notas/actions", () => ({
  changeNoteState: vi.fn(),
  deleteNote: vi.fn(),
  replyNote: vi.fn(),
  sendNote: vi.fn(),
}));
vi.mock("@/app/(interno)/avisos/actions", () => ({
  markAllNoticesRead: vi.fn(),
}));
vi.mock("@/components/requests/mark-notices-read", () => ({
  markNoteNoticesRead: vi.fn(),
}));
vi.mock("@/components/calendar/add-to-calendar", () => ({
  AddToCalendar: () => "calendario",
}));
vi.mock("@/components/retry-notice", () => ({
  RetryNotice: ({ text }: { text: string }) => `retry:${text}`,
}));
vi.mock("@/components/submit-button", () => ({
  SubmitButton: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/components/confirm-form", () => ({
  ConfirmForm: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/components/ui/unsaved-fields", () => ({
  UnsavedFields: () => null,
}));
vi.mock("@/components/account-sheet", () => ({
  SheetDialog: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/components/draft-form", () => ({
  DraftForm: ({ children }: { children: React.ReactNode }) => children,
}));
import NotePage from "@/app/(interno)/notas/[id]/page";
import { NewNoteSheet } from "@/components/notes/new-note-form";
import { BandejaLeer } from "@/components/bandeja/leer";
import { approved, fakeClient, note } from "./bandeja-leer-fake";

const noteId = "10000000-0000-4000-8000-000000000001";
const detail = (over: Record<string, unknown>) => ({
  id: noteId,
  body: "Hola",
  createdAt: "2027-01-01T12:00:00.000Z",
  author: "Carla Domínguez",
  mine: false,
  meetingId: null,
  meetingTitle: null,
  teams: ["Sonido"],
  mentions: [],
  archived: false,
  replies: [],
  ...over,
});
async function pageText(data: unknown) {
  m.rpc.mockResolvedValue({ data, error: null });
  m.access.mockResolvedValue({
    state: "approved",
    client: { rpc: m.rpc, from: vi.fn() },
  });
  return renderToStaticMarkup(
    await NotePage({
      params: Promise.resolve({ id: noteId }),
      searchParams: Promise.resolve({}),
    }),
  );
}
beforeEach(() => vi.resetAllMocks());

describe("quién lee la nota", () => {
  it("la persona mencionada ve a la autora y a sí misma como «vos»", async () => {
    const html = await pageText(
      detail({ mentions: [{ name: "Tomás Benítez", me: true }] }),
    );
    expect(html).toContain("Solo la leen Carla Domínguez y vos");
    expect(html).not.toContain("Tomás Benítez");
  });
  it("con más personas mencionadas: autora, las otras y «vos» al final", async () => {
    const html = await pageText(
      detail({
        mentions: [
          { name: "Tomás Benítez", me: true },
          { name: "Lía Paz", me: false },
        ],
      }),
    );
    expect(html).toContain("Solo la leen Carla Domínguez, Lía Paz y vos");
  });
  it("la autora ve «vos y» las personas mencionadas", async () => {
    const html = await pageText(
      detail({
        mine: true,
        mentions: [{ name: "Tomás Benítez", me: false }],
      }),
    );
    expect(html).toContain("Solo la leen vos y Tomás Benítez");
  });
});

describe("fila de Leer con respuestas", () => {
  async function leer(over: Record<string, unknown>) {
    const { client } = fakeClient(
      {},
      { list_team_notes: { data: [note(1, over)] } },
    );
    return renderToStaticMarkup(
      await BandejaLeer({ access: approved(client), query: {} }),
    );
  }
  it("sin respuestas sigue diciendo quién dejó la nota", async () => {
    expect(await leer({})).toContain("Lucía dejó una nota");
  });
  it("con respuesta de otra persona muestra quién respondió y la hora de esa respuesta", async () => {
    const html = await leer({
      replyCount: 1,
      lastReplyAt: "2026-12-19T20:30:00.000Z",
      lastReplyAuthor: "Tomás Benítez",
      lastReplyMine: false,
    });
    expect(html).toContain("Tomás Benítez respondió");
    expect(html).not.toContain("Lucía dejó una nota");
    expect(html).toContain("17:30");
    expect(html).not.toContain("13:00");
  });
  it("si la última respuesta es de quien mira, dice «Respondiste»", async () => {
    const html = await leer({
      replyCount: 1,
      lastReplyAt: "2026-12-19T20:30:00.000Z",
      lastReplyAuthor: "Yo",
      lastReplyMine: true,
    });
    expect(html).toContain("Respondiste");
  });
  it("en una nota propia respondida por otra persona queda claro que es en la tuya", async () => {
    const html = await leer({
      mine: true,
      replyCount: 1,
      lastReplyAt: "2026-12-19T20:30:00.000Z",
      lastReplyAuthor: "Tomás Benítez",
      lastReplyMine: false,
    });
    expect(html).toContain("Tomás Benítez respondió en tu nota");
  });
});

describe("personas mencionables", () => {
  const sheet = (
    candidates: { userId: string; name: string; teams: string[] }[],
  ) =>
    renderToStaticMarkup(
      createElement(NewNoteSheet, {
        userId: "u",
        data: {
          canSend: true,
          teams: [],
          teamsTruncated: false,
          meetings: [],
          reach: [],
          candidates,
        },
      }),
    );
  const c = (n: number, name: string, teams: string[]) => ({
    userId: `70000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    name,
    teams,
  });
  it("dos personas con el mismo nombre se distinguen por su equipo", () => {
    const html = sheet([
      c(1, "Juan Pérez", ["Música"]),
      c(2, "Juan Pérez", ["Sonido"]),
      c(3, "Ana Gómez", ["Sonido"]),
    ]);
    expect(html).toContain("Juan Pérez · Música");
    expect(html).toContain("Juan Pérez · Sonido");
    expect(html).not.toContain("Ana Gómez ·");
  });
});
