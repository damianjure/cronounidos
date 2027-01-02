// The button that copies the calendar's link says what it does and what came
// out of it, also when the browser refuses.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
import { findAll, mount, open, textOf } from "./helpers/hook-host";

const m = vi.hoisted(() => ({
  make: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("./helpers/hook-host")).hostHooks,
}));
vi.mock("sonner", () => ({ toast: { success: m.success, error: m.error } }));
vi.mock("@/components/ui/confirm-dialog", () => ({
  useConfirm: () => [null, vi.fn().mockResolvedValue(true)],
}));
vi.mock("@/app/(interno)/calendario/actions", () => ({
  regenerateCalendarLink: m.make,
  revokeCalendarLink: vi.fn(),
}));
import { FeedCard } from "@/components/calendar/calendar-subscription";

const URL_ = "https://example.test/crono/api/calendario/abc";
beforeEach(() => {
  for (const f of [m.make, m.success, m.error]) f.mockReset();
  m.make.mockResolvedValue({
    ok: true,
    kind: "personal",
    url: URL_,
    message: "",
  });
});
afterEach(() => vi.unstubAllGlobals());
const answered = () => new Promise((done) => setTimeout(done, 0));

async function withLink() {
  const host = mount(() =>
    (FeedCard as (props: object) => ReactElement)({
      kind: "personal",
      title: "Mi calendario",
      description: "",
      status: null,
      canManage: true,
    }),
  );
  const press = async (name: string) => {
    const button = findAll(
      open(host.output),
      (n) => n.type === "button" && textOf(n) === name,
    )[0];
    if (!button) throw new Error(`No button «${name}»`);
    (button.props.onClick as () => void)();
    await answered();
  };
  await press("Generar enlace");
  return { press, text: () => textOf(open(host.output)) };
}

it("copies the link and confirms it", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  const s = await withLink();
  expect(s.text()).not.toContain("Añadir a Outlook");
  expect(s.text()).toContain(
    "Para Outlook u otra app. Copialo ahora: no se vuelve a mostrar.",
  );
  await s.press("Copiar enlace");
  expect(writeText).toHaveBeenCalledWith(URL_);
  expect(m.success.mock.calls[0][0]).toBe(
    "Enlace copiado. Pegalo en tu app de calendario.",
  );
  expect(m.error).not.toHaveBeenCalled();
});

it.each([
  ["the browser refuses", { writeText: () => Promise.reject(new Error("no")) }],
  ["there is no clipboard", undefined],
])("when %s, it says what to do instead", async (_, clipboard) => {
  vi.stubGlobal("navigator", { clipboard });
  const s = await withLink();
  await s.press("Copiar enlace");
  expect(m.error.mock.calls[0][0]).toBe(
    "No se pudo copiar. Mantené apretado el enlace para copiarlo.",
  );
  expect(m.success).not.toHaveBeenCalled();
  expect(s.text()).toContain(URL_);
});
