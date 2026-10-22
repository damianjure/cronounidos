import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  context: vi.fn(),
  from: vi.fn(),
  insert: vi.fn(),
  rpc: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("@/lib/editor/server", () => ({ editorContext: m.context }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Error(`redirect:${url}`);
  }),
}));
import { saveCatalogItem } from "../src/app/(interno)/cronograma/contenidos/actions";
function song() {
  const f = new FormData();
  f.set("kind", "songs");
  f.set("title", "Canción ficticia");
  f.set("artist", "Grupo QA");
  f.set("active", "on");
  return f;
}
beforeEach(() => {
  vi.resetAllMocks();
  m.context.mockResolvedValue({
    orgId: "org",
    client: { from: m.from, rpc: m.rpc },
  });
  m.from.mockReturnValue({ insert: m.insert });
  m.insert.mockResolvedValue({ error: null });
});
it.each([
  ["spotifyUrl", "https://example.invalid/song"],
  ["youtubeUrl", "https://example.invalid/video"],
])(
  "associates invalid provider with %s before mutation",
  async (field, value) => {
    const f = song();
    f.set(field, value);
    expect(await saveCatalogItem({ message: "" }, f)).toMatchObject({
      fieldErrors: { [field]: expect.any(String) },
    });
    expect(m.context).not.toHaveBeenCalled();
    expect(m.insert).not.toHaveBeenCalled();
  },
);
it("associates blank title without mutation", async () => {
  const f = song();
  f.set("title", "  ");
  expect(await saveCatalogItem({ message: "" }, f)).toMatchObject({
    fieldErrors: { title: expect.any(String) },
  });
  expect(m.from).not.toHaveBeenCalled();
});
it("returns a recoverable database failure without private details", async () => {
  m.insert.mockResolvedValue({ error: { message: "private SQL detail" } });
  const result = await saveCatalogItem({ message: "" }, song());
  expect(result).toEqual({ message: expect.stringContaining("Conservamos") });
  expect(JSON.stringify(result)).not.toContain("private SQL");
});
it("does not bypass editor permission failure", async () => {
  m.context.mockRejectedValue(Error("permission denied"));
  await expect(saveCatalogItem({ message: "" }, song())).rejects.toThrow(
    "permission denied",
  );
  expect(m.from).not.toHaveBeenCalled();
});
it("revalidates successful insert in place and keeps org isolation", async () => {
  expect(await saveCatalogItem({ message: "" }, song())).toEqual({
    ok: true,
    message: "Catálogo actualizado.",
  });
  expect(m.insert).toHaveBeenCalledWith(
    expect.objectContaining({ org_id: "org", title: "Canción ficticia" }),
  );
  expect(m.revalidate).toHaveBeenCalledWith("/canciones");
});
it("keeps guarded RPC for URL resource edits and returns its failure", async () => {
  const f = new FormData();
  f.set("kind", "resources");
  f.set("id", "00000000-0000-4000-8000-000000000001");
  f.set("title", "Recurso QA");
  f.set("url", "https://example.invalid/file");
  f.set("resourceType", "document");
  m.rpc.mockResolvedValue({
    error: { message: "resource linked/private detail" },
  });
  expect(await saveCatalogItem({ message: "" }, f)).toMatchObject({
    message: expect.stringContaining("Conservamos"),
  });
  expect(m.rpc).toHaveBeenCalledWith(
    "update_unlinked_url_resource",
    expect.objectContaining({ p_resource: f.get("id") }),
  );
  expect(m.from).not.toHaveBeenCalled();
});
