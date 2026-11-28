import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  canEditMeetings: vi.fn(),
  editorContext: vi.fn(),
  loadMyResponsibleTeams: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/editor/server", () => ({
  canEditMeetings: m.canEditMeetings,
  editorContext: m.editorContext,
  EditorPermissionDeniedError: class extends Error {},
}));
vi.mock("@/lib/rehearsal-meeting", () => ({
  loadMyResponsibleTeams: m.loadMyResponsibleTeams,
}));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("404");
  }),
}));
import NewMeeting from "../src/app/(interno)/cronograma/nueva/page";

beforeEach(() => {
  vi.resetAllMocks();
  // Plan 4.3: un editor común entra; para las respuestas negativas hace falta
  // que ni edite reuniones ni responda equipos.
  m.canEditMeetings.mockResolvedValue(true);
  m.loadMyResponsibleTeams.mockResolvedValue([]);
});

it("answers the shared 404 when the meeting editor access denies", async () => {
  m.canEditMeetings.mockResolvedValue(false);
  m.loadMyResponsibleTeams.mockResolvedValue([]);
  await expect(
    NewMeeting({ searchParams: Promise.resolve({}) }),
  ).rejects.toThrow("404");
});

it("keeps a team-membership lookup failure as a technical error", async () => {
  m.canEditMeetings.mockResolvedValue(false);
  m.loadMyResponsibleTeams.mockRejectedValue(
    new Error("No se pudieron verificar los permisos."),
  );
  await expect(
    NewMeeting({ searchParams: Promise.resolve({}) }),
  ).rejects.toThrow("No se pudieron verificar los permisos.");
});
