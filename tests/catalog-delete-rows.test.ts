import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  context: vi.fn(),
  maybeSingle: vi.fn(),
}));
vi.mock("@/lib/editor/server", () => ({ editorContext: m.context }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Error(`redirect:${url}`);
  }),
}));
import {
  deleteBlockType,
  deleteMeetingType,
  deleteTemplate,
} from "../src/app/(interno)/cronograma/catalogos/actions";

const ID = "11111111-1111-4111-8111-111111111111";
const form = () => {
  const f = new FormData();
  f.set("id", ID);
  f.set("confirmed", "1");
  return f;
};

// A delete that RLS filtered (or whose row is already gone) affects 0 rows:
// the screen must not report «Cambio guardado» for it (CRONO-4).
beforeEach(() => {
  vi.resetAllMocks();
  const chain: Record<string, unknown> = {};
  chain.delete = () => chain;
  chain.eq = () => chain;
  chain.select = () => chain;
  chain.maybeSingle = m.maybeSingle;
  // Awaiting the chain itself (old code) resolves with no row information.
  chain.then = (resolve: (v: unknown) => void) => resolve({ error: null });
  m.context.mockResolvedValue({
    orgId: "org",
    client: { from: () => chain },
  });
});

it.each([
  ["deleteBlockType", deleteBlockType],
  ["deleteTemplate", deleteTemplate],
  ["deleteMeetingType", deleteMeetingType],
])("%s does not say saved when no row was deleted", async (_name, action) => {
  m.maybeSingle.mockResolvedValue({ data: null, error: null });
  await expect(action(form())).rejects.toThrow(/redirect:.*error=/);
});

it.each([
  ["deleteBlockType", deleteBlockType],
  ["deleteTemplate", deleteTemplate],
  ["deleteMeetingType", deleteMeetingType],
])("%s still succeeds when the row was deleted", async (_name, action) => {
  m.maybeSingle.mockResolvedValue({ data: { id: ID }, error: null });
  await expect(action(form())).rejects.toThrow(
    /redirect:\/cronograma\/catalogos\?(tipo|plantilla|tipoReunion)=1/,
  );
});
