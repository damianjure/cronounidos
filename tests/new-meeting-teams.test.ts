import { expect, it, vi } from "vitest";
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
import {
  MEETING_STEPS_LABEL,
  toggleTeam,
} from "../src/components/editor/new-meeting-form";

// Plan 4.1: Nueva reunión en 3 preguntas y la lista de pasos que sigue la
// reunión creada (flujo del 25/11/2026, decidido).
it("la lista de pasos dice Programa · Personas · Publicar", () => {
  expect(MEETING_STEPS_LABEL).toBe("Programa · Personas · Publicar");
});

// Pregunta 3: la selección múltiple de equipos.
it("elegir un equipo lo suma al final de la selección", () => {
  const first = toggleTeam([], "a", true);
  expect(first).toEqual(["a"]);
  expect(toggleTeam(first, "b", true)).toEqual(["a", "b"]);
});

it("elegir dos veces el mismo equipo no lo duplica", () => {
  expect(toggleTeam(["a", "b"], "a", true)).toEqual(["a", "b"]);
});

it("sacar un equipo lo quita sin tocar el orden de los demás", () => {
  expect(toggleTeam(["a", "b", "c"], "b", false)).toEqual(["a", "c"]);
  expect(toggleTeam(["a"], "a", false)).toEqual([]);
});

it("sacar un equipo que no estaba deja la selección igual", () => {
  expect(toggleTeam(["a", "b"], "z", false)).toEqual(["a", "b"]);
});
