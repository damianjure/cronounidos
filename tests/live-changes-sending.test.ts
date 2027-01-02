// «Enviar cambios al vivo»: it says it is sending, and a lost connection is
// told and stays on screen.
import { beforeEach, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
import { findAll, mount, open, textOf } from "./helpers/hook-host";

const m = vi.hoisted(() => ({ send: vi.fn(), refresh: vi.fn() }));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("./helpers/hook-host")).hostHooks,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: m.refresh }),
}));
vi.mock("@/lib/live-actions", () => ({ sendLiveChanges: m.send }));
import { LiveChangesPanel } from "@/components/live/live-changes-panel";
import { livePendingChanges } from "@/lib/live/model";

const LOST = "No pudimos confirmar el envío: se cortó la conexión. Reintentá.";
beforeEach(() => {
  m.send.mockReset();
  m.refresh.mockReset();
});

function panel() {
  const host = mount(() =>
    (LiveChangesPanel as (props: object) => ReactElement)({
      meetingId: "meeting",
      liveStatus: "running",
      canSend: true,
      initial: livePendingChanges.parse({ pending: false }),
      history: [],
    }),
  );
  const all = (type: string) =>
    findAll(open(host.output), (n) => n.type === type);
  return {
    button: () => all("button")[0],
    alert: () =>
      findAll(open(host.output), (n) => n.props.role === "alert").map(textOf),
    press: () => (all("button")[0].props.onClick as () => void)(),
  };
}
const answered = () => new Promise((done) => setTimeout(done, 0));

it("says «Enviando…» until the answer comes, and sends once", async () => {
  let reply!: (value: unknown) => void;
  m.send.mockReturnValue(new Promise((yes) => (reply = yes)));
  const s = panel();
  s.press();
  expect(textOf(s.button())).toBe("Enviando…");
  expect(s.button().props).toMatchObject({ disabled: true, "aria-busy": true });
  s.press();
  expect(m.send).toHaveBeenCalledTimes(1);
  reply({ ok: true });
  await answered();
  expect(textOf(s.button())).toBe("Enviar cambios al vivo");
  expect(m.refresh).toHaveBeenCalledTimes(1);
  expect(s.alert()).toEqual([]);
});

it("a lost connection is told, and the next try clears it", async () => {
  m.send.mockRejectedValueOnce(new Error("network"));
  const s = panel();
  s.press();
  await answered();
  expect(s.alert()).toEqual([LOST]);
  expect(s.button().props.disabled).toBe(false);
  m.send.mockResolvedValue({ ok: true });
  s.press();
  expect(s.alert()).toEqual([]);
  await answered();
  expect(s.alert()).toEqual([]);
});

it("a refusal keeps the server's words", async () => {
  m.send.mockResolvedValue({ ok: false, message: "No hay cambios." });
  const s = panel();
  s.press();
  await answered();
  expect(s.alert()).toEqual(["No hay cambios."]);
  expect(m.refresh).not.toHaveBeenCalled();
});
