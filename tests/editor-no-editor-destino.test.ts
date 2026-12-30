import { beforeEach, expect, it, vi } from "vitest";

// Quien no edita llega a /cronograma/:id: nunca por un `notFound()` tardío (el
// navegador tiene que hidratar para pintarlo: ~1,4 s con CPU ×4). Ve la vista
// de consulta en el lugar, o «No encontramos» como elemento.
const m = vi.hoisted(() => ({
  visible: vi.fn(),
  manages: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ notFound: m.notFound }));
vi.mock("@/lib/editor/server", async (original) => ({
  ...(await original<object>()),
  canEditMeetings: async () => false,
}));
vi.mock("@/lib/meeting-origin", () => ({ meetingOrigin: async () => null }));
vi.mock("@/lib/meeting-visible", () => ({ meetingVisible: m.visible }));
vi.mock("@/lib/rehearsal-meeting", async (original) => ({
  ...(await original<object>()),
  loadRehearsalInfo: async () => ({ manages: m.manages() }),
}));
vi.mock("@/components/meeting/led-draft", () => ({ LedDraft: () => null }));
vi.mock("@/app/(interno)/cronograma/[id]/ver/consultation", () => ({
  Consultation: () => null,
}));
import { EditorContent } from "../src/app/(interno)/cronograma/[id]/editor-content";
import { Consultation } from "../src/app/(interno)/cronograma/[id]/ver/consultation";
import { LedDraft } from "../src/components/meeting/led-draft";

const id = "11111111-1111-4111-8111-111111111111";
beforeEach(() => {
  vi.clearAllMocks();
  m.manages.mockReturnValue(false);
});

it("sin permiso de editar y con la reunión visible: la vista de consulta en el lugar", async () => {
  m.visible.mockResolvedValue(true);
  const out = (await EditorContent({
    id,
    query: { volver: "inicio" },
  })) as { type: unknown; props: { id: string; query: { volver?: string } } };
  expect(out.type).toBe(Consultation);
  expect(out.props).toMatchObject({ id, query: { volver: "inicio" } });
  expect(m.notFound).not.toHaveBeenCalled();
});

it("sin permiso de editar y sin ver la reunión: el borrador de solo lectura o «No encontramos», no notFound()", async () => {
  m.visible.mockResolvedValue(false);
  const out = (await EditorContent({ id, query: {} })) as {
    type: unknown;
    props: { id: string };
  };
  expect(out.type).toBe(LedDraft);
  expect(out.props.id).toBe(id);
  expect(m.notFound).not.toHaveBeenCalled();
});
