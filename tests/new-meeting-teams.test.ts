import { expect, it, vi } from "vitest";
vi.mock("@/app/(interno)/cronograma/nueva/preview-actions", () => ({
  creationPreview: vi.fn(),
  meetingsOnDay: vi.fn(),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/app/(interno)/cronograma/actions", () => ({
  createMeeting: vi.fn(),
  baseAnswerSummary: vi.fn(),
}));
// Plan 4.3: la tarjeta «Ensayo de mi equipo» vive en el mismo archivo y usa
// sus propias acciones; acá solo se prueban las del alta común.
vi.mock("@/lib/rehearsal-actions", () => ({ createTeamRehearsal: vi.fn() }));
vi.mock("@/lib/editor/server", () => ({
  editorContext: vi.fn(),
  EditorPermissionDeniedError: class extends Error {},
}));
import { MEETING_STEPS_LABEL } from "../src/components/editor/new-meeting-form";

// Plan 4.1: Nueva reunión en 3 preguntas y la lista de pasos que sigue la
// reunión creada (flujo del 25/11/2026, decidido).
it("la ayuda cuenta los pasos después de crearla", () => {
  expect(MEETING_STEPS_LABEL).toBe(
    "Armás el programa, sumás a las personas y la publicás.",
  );
});
