import { beforeEach, expect, it, vi } from "vitest";

// T1: the server refuses a destructive action whose form did not carry
// `confirmed=1` (no JavaScript, or a tap before hydration), and does not even
// touch the database.
const m = vi.hoisted(() => ({ touched: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  RedirectType: { replace: "replace" },
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
vi.mock("@/lib/auth", () => ({
  requireAccess: () => {
    m.touched();
    return Promise.resolve({ state: "anonymous" });
  },
}));
vi.mock("@/lib/editor/server", () => ({
  editorContext: () => {
    m.touched();
    throw new Error("editorContext must not run");
  },
}));
import {
  deleteBlockTemplate,
  deleteBlockType,
  deleteMeetingType,
  deleteTemplate,
  replaceTemplateDefinition,
} from "@/app/(interno)/cronograma/catalogos/actions";
import { deleteCatalogItem } from "@/app/(interno)/cronograma/contenidos/actions";
import { deleteNote } from "@/app/(interno)/notas/actions";
import {
  cancelAreaTask,
  deleteAreaTask,
  removeAreaMember,
} from "@/app/(interno)/mi-area/actions";
import { removeUnlinkedMember } from "@/app/(interno)/mi-area/equipo/actions";
import { isConfirmed } from "@/lib/confirmed";

const id = "11111111-1111-4111-8111-111111111111";
const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};
beforeEach(() => m.touched.mockClear());

it("isConfirmed solo acepta «1»", () => {
  expect(isConfirmed(form({ confirmed: "1" }))).toBe(true);
  for (const v of ["", "0", "true", "yes"])
    expect(isConfirmed(form({ confirmed: v }))).toBe(false);
  expect(isConfirmed(form({}))).toBe(false);
});
for (const [name, run, target] of [
  ["deleteBlockType", () => deleteBlockType(form({ id })), "catalogos"],
  ["deleteTemplate", () => deleteTemplate(form({ id })), "catalogos"],
  ["deleteMeetingType", () => deleteMeetingType(form({ id })), "catalogos"],
  ["deleteBlockTemplate", () => deleteBlockTemplate(form({ id })), "catalogos"],
  [
    "replaceTemplateDefinition",
    () => replaceTemplateDefinition(form({ id, meetingId: id, version: "1" })),
    "catalogos",
  ],
  [
    "deleteCatalogItem",
    () => deleteCatalogItem(form({ id, kind: "series" })),
    "contenidos",
  ],
  ["deleteNote", () => deleteNote(form({ noteId: id })), "notas"],
  [
    "removeAreaMember",
    () => removeAreaMember(form({ team: id, user: id })),
    "equipo",
  ],
  [
    "removeUnlinkedMember",
    () => removeUnlinkedMember(form({ team: id, person: id })),
    "equipo",
  ],
  [
    "cancelAreaTask",
    () =>
      cancelAreaTask(form({ meeting: id, team: id, task: id, reason: "x" })),
    "mi-area",
  ],
  [
    "deleteAreaTask",
    () =>
      deleteAreaTask(form({ meeting: id, team: id, task: id, reason: "x" })),
    "mi-area",
  ],
] as const) {
  it(`${name} sin confirmed=1 vuelve con error=confirmar y no toca nada`, async () => {
    await expect(run()).rejects.toThrow(/error=confirmar/);
    expect(m.touched).not.toHaveBeenCalled();
    expect(target).toBeTruthy();
  });
}
