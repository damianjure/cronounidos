import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const rpc = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({ state: "approved", client: { rpc } }),
}));
import { addParallelProgram } from "@/app/(interno)/cronograma/[id]/actions";
import { ParallelFields } from "@/components/editor/parallel-program-form";
import { ParallelCreated } from "@/components/editor/parallel-programs";

const parent = "00000000-0000-4000-8000-000000000001";
const child = "00000000-0000-4000-8000-000000000002";
const submit = (name: string, start: string) => {
  const form = new FormData();
  form.set("parentId", parent);
  form.set("name", name);
  form.set("start", start);
  return addParallelProgram({ failed: false, name: "", start: "10:00" }, form);
};

describe("F06B: a failed parallel program keeps what was typed", () => {
  beforeEach(() => rpc.mockReset());
  it("a database error answers with the typed fields", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "x" } });
    await expect(submit("Niños", "11:30")).resolves.toEqual({
      failed: true,
      name: "Niños",
      start: "11:30",
    });
  });
  it("invalid input keeps the fields and calls nothing", async () => {
    await expect(submit("  ", "11:30")).resolves.toEqual({
      failed: true,
      name: "  ",
      start: "11:30",
    });
    expect(rpc).not.toHaveBeenCalled();
  });
  it("the form shows the typed fields, the error and a retry", () => {
    const html = renderToStaticMarkup(
      h(ParallelFields, {
        state: { failed: true, name: "Niños", start: "11:30" },
      }),
    );
    expect(html).toContain('value="Niños"');
    expect(html).toContain('value="11:30"');
    expect(html).toContain("No se pudo agregar el programa paralelo.");
    expect(html).toContain("Reintentar");
  });
  it("success opens the new program, remembering the main one", async () => {
    rpc.mockResolvedValue({ data: { meetingId: child }, error: null });
    await expect(submit("Niños", "11:30")).rejects.toThrow(
      `redirect:/cronograma/${child}?principal=${parent}`,
    );
  });
  it("the confirmation links to the main program", () => {
    const html = renderToStaticMarkup(h(ParallelCreated, { parentId: parent }));
    expect(html).toContain("Programa paralelo creado.");
    expect(html).toContain(`href="/cronograma/${parent}"`);
  });
  it("a made-up parent in the address shows nothing", () => {
    expect(
      renderToStaticMarkup(h(ParallelCreated, { parentId: "javascript:x" })),
    ).toBe("");
  });
});
