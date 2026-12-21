import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ rpc: vi.fn(), revalidate: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  RedirectType: { replace: "replace" },
}));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({ state: "approved", client: { rpc: m.rpc } }),
}));
import { saveMyMessage } from "@/app/(interno)/cronograma/[id]/ver/actions";
import { MyMessage } from "@/components/meeting/my-message";

const meetingId = "00000000-0000-4000-8000-000000000001";
const messageId = "00000000-0000-4000-8000-000000000002";
const send = (title: string, slidesUrl = "") => {
  const form = new FormData();
  for (const [k, v] of Object.entries({
    meetingId,
    messageId,
    title,
    slidesUrl,
  }))
    form.set(k, v);
  return saveMyMessage({ message: "" }, form);
};
beforeEach(() => {
  vi.clearAllMocks();
  m.rpc.mockResolvedValue({ error: null });
});

it("saves the title and the slides, nothing else", async () => {
  expect(await send(" Raíces ")).toMatchObject({ ok: true });
  expect(m.rpc).toHaveBeenCalledWith("save_my_message", {
    p_meeting: meetingId,
    p_message: messageId,
    p_title: "Raíces",
    p_slides_url: null,
  });
  expect(m.revalidate).toHaveBeenCalledWith(`/cronograma/${meetingId}/ver`);
});

it("says which field is wrong without calling the database", async () => {
  const result = await send(" ", "http://x.com");
  expect(Object.keys(result.fieldErrors!)).toEqual(["title", "slidesUrl"]);
  const at = await send("T", "https://www.canva.com/@ana");
  expect(Object.keys(at.fieldErrors!)).toEqual(["slidesUrl"]);
  expect(m.rpc).not.toHaveBeenCalled();
});

it("tells a lost permission from a failed connection", async () => {
  m.rpc.mockResolvedValueOnce({
    error: { code: "42501", message: "Forbidden" },
  });
  expect((await send("T")).message).toContain("no figurás como predicador");
  m.rpc.mockResolvedValueOnce({ error: { code: "", message: "fetch failed" } });
  expect((await send("T")).message).toContain("No se guardó");
});

it("the closed row says the title and that slides are missing", () => {
  const html = (slidesUrl: string | null, locked = false) =>
    renderToStaticMarkup(
      h(MyMessage, {
        meetingId,
        message: { id: messageId, title: "Raíces", slidesUrl, locked },
      }),
    );
  expect(html(null)).toContain("Raíces · sin diapositivas");
  expect(html("https://x.com/a")).not.toContain("sin diapositivas");
  expect(html(null, true)).toContain("Pedile el cambio a Coordinación");
  expect(html(null, true)).not.toContain("<form");
});
