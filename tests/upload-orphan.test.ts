import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  rpc: vi.fn(),
  upload: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));
vi.mock("@/lib/supabase/admin", () => ({ adminClient: vi.fn() }));
vi.mock("@/lib/editor/server", () => ({
  editorContext: async () => ({
    orgId: "org",
    client: {
      storage: { from: () => ({ upload: mocks.upload }) },
      from: () => ({ insert: mocks.insert }),
      rpc: mocks.rpc,
    },
  }),
}));
import { uploadResource } from "@/app/(interno)/cronograma/contenidos/upload";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.upload.mockResolvedValue({ error: null });
  mocks.insert.mockResolvedValue({ error: { message: "boom" } });
});
it("si falla guardar y tampoco se puede encolar el archivo, avisa cleanup=1 en vez de lanzar (CRONO-6)", async () => {
  mocks.rpc.mockResolvedValue({ error: { message: "no" } });
  const form = new FormData();
  form.set("title", "Guía");
  form.set(
    "file",
    new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31])], "a.pdf", {
      type: "application/pdf",
    }),
  );
  await expect(uploadResource(form)).rejects.toThrow(
    "redirect:/cronograma/contenidos?tipo=resources&error=guardar&cleanup=1",
  );
});
