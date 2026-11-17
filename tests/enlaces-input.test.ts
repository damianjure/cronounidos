import { beforeEach, expect, it, vi } from "vitest";
import { parseCatalogInput } from "@/lib/editor/catalog-input";

const form = (values: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
};

it("accepts slides on a message and treats blank as none", () => {
  expect(
    parseCatalogInput(
      "messages",
      form({ title: "M", slidesUrl: "https://www.canva.com/design/x" }),
    ),
  ).toMatchObject({ slides_url: "https://www.canva.com/design/x" });
  expect(parseCatalogInput("messages", form({ title: "M" }))).toMatchObject({
    slides_url: null,
  });
});
it.each([
  "http://canva.com/x",
  "javascript:alert(1)",
  "https://u:p@canva.com/x",
  "canva",
])("rejects the slides link %s", (bad) => {
  expect(() =>
    parseCatalogInput("messages", form({ title: "M", slidesUrl: bad })),
  ).toThrow();
});
it("keeps the optional note of a resource within 500 characters", () => {
  const ok = { title: "V", url: "https://youtu.be/a", resourceType: "link" };
  expect(
    parseCatalogInput("resources", form({ ...ok, note: "Minuto 0:10" })),
  ).toMatchObject({
    note: "Minuto 0:10",
  });
  expect(parseCatalogInput("resources", form(ok))).toMatchObject({
    note: null,
  });
  expect(() =>
    parseCatalogInput("resources", form({ ...ok, note: "n".repeat(501) })),
  ).toThrow();
});

const m = vi.hoisted(() => ({
  context: vi.fn(),
  from: vi.fn(),
  insert: vi.fn(),
  select: vi.fn(),
  single: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("@/lib/editor/server", () => ({ editorContext: m.context }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
import { createBlockLink } from "../src/app/(interno)/cronograma/actions";
beforeEach(() => {
  vi.resetAllMocks();
  m.context.mockResolvedValue({ orgId: "org", client: { from: m.from } });
  m.from.mockReturnValue({ insert: m.insert });
  m.insert.mockReturnValue({ select: m.select });
  m.select.mockReturnValue({ single: m.single });
  m.single.mockResolvedValue({ data: { id: "r1" }, error: null });
});
it("creates a link resource for the editor's org with its note", async () => {
  const result = await createBlockLink({
    url: "https://youtu.be/a",
    title: " Video ",
    note: " Minuto 0:10 ",
  });
  expect(result).toEqual({
    ok: true,
    id: "r1",
    name: "Video",
    url: "https://youtu.be/a",
  });
  expect(m.from).toHaveBeenCalledWith("resources");
  expect(m.insert).toHaveBeenCalledWith({
    org_id: "org",
    title: "Video",
    url: "https://youtu.be/a",
    resource_type: "link",
    note: "Minuto 0:10",
  });
});
it("refuses a bad link or title before touching the database", async () => {
  for (const input of [
    { url: "http://youtu.be/a", title: "V", note: "" },
    { url: "https://youtu.be/a", title: " ", note: "" },
    { url: "https://youtu.be/a", title: "V", note: "n".repeat(501) },
  ])
    expect(await createBlockLink(input)).toMatchObject({ ok: false });
  expect(m.context).not.toHaveBeenCalled();
});
it("answers without private details when the database refuses", async () => {
  m.single.mockResolvedValue({
    data: null,
    error: { message: "row-level security private" },
  });
  const result = await createBlockLink({
    url: "https://youtu.be/a",
    title: "V",
    note: "",
  });
  expect(result).toMatchObject({ ok: false });
  expect(JSON.stringify(result)).not.toContain("private");
});
it("answers with a message when the session is lost or not an editor", async () => {
  m.context.mockRejectedValue(new Error("no"));
  expect(
    await createBlockLink({ url: "https://youtu.be/a", title: "V", note: "" }),
  ).toMatchObject({ ok: false });
  expect(m.from).not.toHaveBeenCalled();
});
