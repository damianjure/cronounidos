// «No puedo seguir» of En vivo: the question before it is sent, who is told,
// and «Ya puedo seguir» while nobody accepted.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
import { findAll, mount, open, textOf, type Node } from "./helpers/hook-host";

const m = vi.hoisted(() => ({
  rpc: vi.fn(),
  ask: vi.fn(),
  undo: vi.fn(),
  listeners: new Set<() => void>(),
}));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("./helpers/hook-host")).hostHooks,
}));
vi.mock("@/lib/supabase/browser", () => ({
  browserClient: () => ({ rpc: m.rpc }),
}));
vi.mock("@/lib/live-actions", () => ({
  stepDownLive: m.ask,
  undoStepDownLive: m.undo,
}));
vi.mock("@/components/ui/button", async () => ({
  Button: (await import("./helpers/hook-host")).stub("Button"),
}));
vi.mock("@/components/live/live-dialog", async () => ({
  LiveDialog: (await import("./helpers/hook-host")).stub("LiveDialog"),
}));
import { LiveOwnPosts } from "@/components/live/live-own-posts";
import { stepDownTexts } from "@/lib/live/own-posts";

const uid = (n: number) =>
  `90000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const row = (over: Record<string, unknown> = {}) => ({
  assignment_id: uid(2),
  team_id: uid(3),
  team_name: "Música",
  role_name: "Guitarra",
  request_id: null,
  told: ["Carla Suárez"],
  has_lead: true,
  only_me: false,
  ...over,
});
const answer = (...rows: unknown[]) =>
  m.rpc.mockResolvedValue({ data: rows, error: null });

beforeEach(() => {
  vi.useFakeTimers();
  m.listeners.clear();
  vi.stubGlobal("document", {
    visibilityState: "visible",
    addEventListener: (_: string, f: () => void) => m.listeners.add(f),
    removeEventListener: (_: string, f: () => void) => m.listeners.delete(f),
  });
  for (const f of [m.rpc, m.ask, m.undo]) f.mockReset();
  m.ask.mockResolvedValue({ ok: true });
  m.undo.mockResolvedValue({ ok: true });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function screen() {
  const host = mount(() =>
    (LiveOwnPosts as (props: object) => ReactElement)({ meetingId: uid(1) }),
  );
  await host.advance(1);
  const all = (match: (node: Node) => boolean) =>
    findAll(open(host.output), match);
  return {
    ...host,
    text: () => textOf(open(host.output)),
    dialog: () => all((n) => n.type === "LiveDialog")[0]?.props,
    button: (name: string) =>
      all((n) => n.type === "Button" && textOf(n) === name)[0],
    async press(name: string) {
      const button = all((n) => n.type === "Button" && textOf(n) === name)[0];
      if (!button) throw new Error(`No button «${name}»`);
      (button.props.onClick as () => void)();
      await host.settle();
    },
  };
}

it("shows nothing to who has no post in this meeting, or when it cannot be read", async () => {
  answer();
  expect((await screen()).text()).toBe("");
  m.rpc.mockResolvedValue({ data: null, error: { message: "x" } });
  expect((await screen()).text()).toBe("");
});

it("asks first: nothing is sent until it is confirmed", async () => {
  answer(row());
  const s = await screen();
  expect(s.text()).toContain("Te toca: Música · Guitarra");
  await s.press("No puedo seguir");
  expect(s.dialog()).toMatchObject({
    open: true,
    title: "¿Avisamos que no podés seguir?",
    description:
      "Le llega a Carla, Responsable de Música. Tu puesto queda sin cubrir hasta que alguien acepte.",
  });
  await s.press("Volver");
  expect(s.dialog()!.open).toBe(false);
  expect(m.ask).not.toHaveBeenCalled();
});

it("tells who was told, and undoes it", async () => {
  answer(row());
  const s = await screen();
  await s.press("No puedo seguir");
  answer(row({ request_id: uid(9) }));
  await s.press("Avisar a Carla");
  expect(m.ask).toHaveBeenCalledWith(uid(1), uid(2));
  expect(s.text()).toContain("Le avisamos a Carla.");
  expect(s.text()).toContain(
    "Tu puesto sigue sin cubrir hasta que alguien acepte.",
  );
  answer(row());
  await s.press("Ya puedo seguir");
  expect(m.undo).toHaveBeenCalledWith(uid(1), uid(9));
  expect(s.text()).toContain("No puedo seguir");
});

it("says that somebody already took the post, and drops the button", async () => {
  answer(row({ request_id: uid(9) }));
  const s = await screen();
  m.undo.mockResolvedValue({
    ok: false,
    message: "Ese pedido ya se resolvió.",
  });
  answer();
  await s.press("Ya puedo seguir");
  expect(s.text()).toContain("Ese pedido ya se resolvió.");
  await expect(s.press("Ya puedo seguir")).rejects.toThrow(/No button/);
});

it("does not claim it was sent when the answer never came", async () => {
  answer(row());
  const s = await screen();
  await s.press("No puedo seguir");
  m.ask.mockRejectedValue(new Error("offline"));
  await s.press("Avisar a Carla");
  expect(s.text()).toContain("No se guardó");
  expect(s.text()).not.toContain("Le avisamos");
});

it("keeps asking only while a request is open", async () => {
  answer(row());
  const idle = await screen();
  const before = m.rpc.mock.calls.length;
  await idle.advance(30000);
  expect(m.rpc.mock.calls.length).toBe(before);
  answer(row({ request_id: uid(9) }));
  const waiting = await screen();
  const open = m.rpc.mock.calls.length;
  await waiting.advance(10000);
  expect(m.rpc.mock.calls.length).toBeGreaterThan(open);
});

it("reads again by itself when the first read failed", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "offline" } });
  const s = await screen();
  expect(s.text()).toBe("");
  answer(row());
  await s.advance(10000);
  expect(s.text()).toContain("No puedo seguir");
});

it("saved but not read back: says it was saved, then shows who was told", async () => {
  answer(row());
  const s = await screen();
  await s.press("No puedo seguir");
  m.rpc.mockResolvedValue({ data: null, error: { message: "offline" } });
  await s.press("Avisar a Carla");
  expect(s.text()).toContain("Se guardó.");
  answer(row({ request_id: uid(9) }));
  await s.advance(10000);
  expect(s.text()).toContain("Le avisamos a Carla.");
  expect(s.text()).not.toContain("Se guardó.");
});

it("the answer was lost but it was saved: never asks to try again", async () => {
  answer(row());
  const s = await screen();
  await s.press("No puedo seguir");
  m.ask.mockRejectedValue(new Error("offline"));
  answer(row({ request_id: uid(9) }));
  await s.press("Avisar a Carla");
  expect(s.text()).toContain("Le avisamos a Carla.");
  expect(s.text()).not.toContain("No se guardó");
});

it("neither the answer nor the read came: says it is not known", async () => {
  answer(row());
  const s = await screen();
  await s.press("No puedo seguir");
  m.ask.mockRejectedValue(new Error("offline"));
  m.rpc.mockResolvedValue({ data: null, error: { message: "offline" } });
  await s.press("Avisar a Carla");
  expect(s.text()).toContain("No sabemos si se guardó");
  answer(row());
  await s.advance(10000);
  expect(s.text()).not.toContain("No sabemos");
  expect(s.text()).toContain("No puedo seguir");
});

it("names who is told in each case", () => {
  const post = {
    id: uid(2),
    team: "Música",
    role: "Guitarra",
    requestId: null,
    told: ["Carla Suárez", "Juan Paz"],
    hasLead: true,
    onlyMe: false,
  };
  expect(stepDownTexts(post).ask).toContain(
    "Le llega a Carla y Juan, Responsables de Música.",
  );
  expect(stepDownTexts({ ...post, hasLead: false }).ask).toContain(
    "Le llega a Carla y Juan, a cargo de Música.",
  );
  // Nobody can receive it: it is never said that somebody was told.
  const nobody = stepDownTexts({ ...post, told: [] });
  expect(nobody.after).toContain("no le llegó a nadie");
  expect(nobody.sent).not.toContain("avisamos");
  expect(stepDownTexts({ ...post, told: [], onlyMe: true })).toMatchObject({
    send: "Dejar sin cubrir",
    sent: "Tu puesto quedó sin cubrir.",
  });
});

it("says it is telling them until the answer comes, with the question open", async () => {
  answer(row());
  const s = await screen();
  let reply!: (value: unknown) => void;
  m.ask.mockReturnValue(new Promise((yes) => (reply = yes)));
  await s.press("No puedo seguir");
  await s.press("Avisar a Carla");
  expect(s.dialog()!.open).toBe(true);
  expect(s.button("Avisando…")!.props).toMatchObject({
    "aria-busy": true,
    disabled: true,
  });
  // Neither the button nor Esc may close it half way.
  expect(s.button("Volver")!.props.disabled).toBe(true);
  (s.dialog()!.onClose as () => void)();
  expect(s.dialog()!.open).toBe(true);
  answer(row({ request_id: uid(9) }));
  reply({ ok: true });
  await s.settle();
  expect(s.dialog()!.open).toBe(false);
  expect(s.text()).toContain("Le avisamos a Carla.");
});

it("«Ya puedo seguir» says it is saving while it waits", async () => {
  answer(row({ request_id: uid(9) }));
  const s = await screen();
  let reply!: (value: unknown) => void;
  m.undo.mockReturnValue(new Promise((yes) => (reply = yes)));
  await s.press("Ya puedo seguir");
  expect(s.button("Guardando…")!.props["aria-busy"]).toBe(true);
  answer(row());
  reply({ ok: true });
  await s.settle();
  expect(s.text()).toContain("No puedo seguir");
});
