import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ redirect: vi.fn(), access: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
import { sendNote } from "@/app/(interno)/notas/actions";
import { noteErrorText } from "@/lib/team-notes";

const TEAM = "00000000-0000-4000-8000-000000000009";
const send = (values: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.append(k, v);
  return sendNote(f);
};
beforeEach(() => vi.resetAllMocks());

it("a note with no team ticked says what is missing", async () => {
  await send({ body: "Hola", meetingId: "" });
  expect(m.redirect).toHaveBeenCalledWith("/bandeja?tab=enviado&error=equipo");
  expect(noteErrorText.equipo).toBe("Elegí al menos un equipo.");
});
it("any other bad field keeps the old text", async () => {
  await send({ body: "", meetingId: "", team: TEAM });
  expect(m.redirect).toHaveBeenCalledWith("/bandeja?tab=enviado&error=datos");
  expect(noteErrorText.datos).toBe("Revisá el texto e intentá de nuevo.");
});
