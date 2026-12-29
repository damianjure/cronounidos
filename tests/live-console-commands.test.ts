// What each control of the live console sends, and what it does when the server
// says no or does not answer.
import { afterEach, beforeEach, expect, it } from "vitest";
import { liveSnapshot } from "@/lib/live/model";
import {
  advanced,
  answer,
  console_,
  deferred,
  install,
  MEETING,
  noParts,
  uid,
  uninstall,
  world,
} from "./helpers/live-host";
import { findAll, textOf } from "./helpers/hook-host";

beforeEach(install);
afterEach(uninstall);

const NEXT = "Siguiente: Prédica";
const STALE = "Respuesta no recibida";
const reads = () => world.read.mock.calls.length;
const sent = () => world.actions.operateLive.mock.calls.map(([c]) => c);
const controlling = () => ({
  ...noParts(),
  control: { hasController: true, isMe: true, takenAt: null },
});

it("«Siguiente» sends the version it saw, once, however often it is pressed", async () => {
  const screen = await console_();
  const reply = deferred<unknown>();
  world.actions.operateLive.mockReturnValue(reply.promise);
  await screen.press(NEXT);
  expect(screen.button(NEXT).props.disabled).toBe(true);
  await screen.press(NEXT);
  expect(sent()).toEqual([
    expect.objectContaining({
      meetingId: MEETING,
      version: 3,
      command: "next",
    }),
  ]);
  reply.resolve({
    ok: true,
    snapshot: liveSnapshot.parse({
      ...answer(advanced()).data,
      serverNow: "2099-11-01T13:06:00Z",
    }),
  });
  await screen.settle();
  expect(screen.nowHeading()).toBe("Prédica");
});

it("a lost answer keeps the same request, so retrying cannot advance twice", async () => {
  const screen = await console_();
  world.actions.operateLive.mockRejectedValue(new Error("network"));
  const slow = deferred<unknown>();
  world.read.mockReturnValueOnce(slow.promise);
  await screen.press(NEXT);
  expect(screen.alert()).toContain(STALE);
  expect(screen.button(NEXT).props.disabled).toBe(true);
  slow.resolve(answer());
  await screen.settle();
  expect(screen.alert()).toBeNull();
  expect(screen.button(NEXT).props.disabled).toBe(false);
  await screen.press(NEXT);
  const [first, second] = sent();
  expect(second.requestId).toBe(first.requestId);
});

it("a refusal is shown, read again and not reused", async () => {
  const screen = await console_();
  world.actions.operateLive.mockResolvedValue({
    ok: false,
    message: "Otra persona tiene el control.",
    denied: false,
    unavailable: false,
  });
  const before = reads();
  await screen.press(NEXT);
  expect(screen.alert()).toBe("Otra persona tiene el control.");
  expect(reads()).toBe(before + 1);
  await screen.press(NEXT);
  const [first, second] = sent();
  expect(second.requestId).not.toBe(first.requestId);
});

it("sends nothing without network", async () => {
  const screen = await console_();
  (navigator as { onLine: boolean }).onLine = false;
  await screen.press(NEXT);
  expect(sent()).toEqual([]);
});

it("start asks first and then sends «start»", async () => {
  const screen = await console_({ status: "ready" });
  await screen.press("Iniciar reunión");
  await screen.call(screen.stubs("LiveStartConfirm")[0], "onConfirm");
  expect(sent().map((c) => c.command)).toEqual(["start"]);
});

it("the start confirmation can be dismissed without sending", async () => {
  const screen = await console_({ status: "ready" });
  await screen.press("Iniciar reunión");
  await screen.call(screen.stubs("LiveStartConfirm")[0], "onCancel");
  expect(screen.stubs("LiveStartConfirm")).toEqual([]);
  expect(sent()).toEqual([]);
});

it("the menu finishes a block, syncs, releases and opens its dialogs", async () => {
  world.parts = controlling();
  const screen = await console_();
  const select = (action: string) =>
    screen.call(screen.stubs("LiveActionsMenu")[0], "onSelect", action);
  const openDialogs = () =>
    screen
      .stubs("LiveDialog")
      .filter((d) => d.props.open)
      .map((d) => d.props.title);
  await select("finish_block");
  expect(sent().map((c) => c.command)).toEqual(["finish_block"]);
  await select("previous");
  expect(sent().map((c) => c.command)).toEqual(["finish_block", "previous"]);
  const before = reads();
  await select("sync");
  expect(reads()).toBe(before + 1);
  await select("release");
  expect(world.actions.controlLive).toHaveBeenLastCalledWith(
    MEETING,
    "release",
    undefined,
  );
  world.actions.readLiveCandidates.mockResolvedValue({
    ok: true,
    candidates: [{ userId: uid(40), name: "Ana" }],
  });
  await select("handover");
  expect(openDialogs()).toEqual(["Ceder el control"]);
  const picker = () => screen.stubs("HandoverPicker")[0];
  expect(picker().props.candidates).toEqual([{ userId: uid(40), name: "Ana" }]);
  await screen.call(picker(), "onSend", uid(40));
  expect(world.actions.handOverLive).toHaveBeenCalledWith(MEETING, uid(40));
  expect(openDialogs()).toEqual([]);
  await select("message");
  expect(openDialogs()).toEqual(["Enviar mensaje"]);
  await screen.call(screen.stubs("LiveDialog")[0], "onClose");
  expect(openDialogs()).toEqual([]);
});

it("says why the hand-over list could not be loaded", async () => {
  world.parts = controlling();
  const screen = await console_();
  world.actions.readLiveCandidates.mockResolvedValue({
    ok: false,
    message: "No se pudo cargar la lista.",
  });
  await screen.call(screen.stubs("LiveActionsMenu")[0], "onSelect", "handover");
  expect(screen.stubs("HandoverPicker")[0].props.error).toBe(
    "No se pudo cargar la lista.",
  );
});

it("the fold shown once everything is done sends «close»", async () => {
  world.parts = controlling();
  const done = {
    id: uid(10),
    name: "Apertura",
    durationSeconds: 600,
    plannedStart: "2099-11-01T13:00:00Z",
    actualStart: "2099-11-01T13:00:00Z",
    actualEnd: "2099-11-01T13:04:00Z",
    status: "finished",
  };
  const screen = await console_({ blocks: [done], activeBlockId: null });
  const confirms = screen.stubs("LiveCloseConfirm");
  expect(confirms).toHaveLength(2);
  await screen.call(confirms[0], "onConfirm");
  expect(sent().map((c) => c.command)).toEqual(["close"]);
});

it("the close dialog sends «close»", async () => {
  world.parts = controlling();
  const screen = await console_({ blocks: [], activeBlockId: null });
  await screen.call(screen.stubs("LiveActionsMenu")[0], "onSelect", "close");
  const [dialogConfirm] = screen.stubs("LiveCloseConfirm");
  await screen.call(dialogConfirm, "onConfirm");
  expect(sent().map((c) => c.command)).toEqual(["close"]);
});

it("taking the control asks first and keeps the refusal next to the button", async () => {
  world.parts = {
    ...noParts(),
    control: {
      hasController: true,
      isMe: false,
      takenAt: "2099-11-01T13:01:00Z",
      controllerName: "Ana",
    },
  };
  const screen = await console_();
  const take = () => screen.stubs("TakeControl")[0];
  await screen.call(take(), "onAsk");
  expect(take().props.confirming).toBe(true);
  await screen.call(take(), "onCancel");
  expect(take().props.confirming).toBe(false);
  world.actions.controlLive.mockResolvedValue({
    ok: false,
    message: "Todavía no.",
  });
  await screen.call(take(), "onAsk");
  await screen.call(take(), "onConfirm");
  expect(world.actions.controlLive).toHaveBeenCalledWith(
    MEETING,
    "take",
    "2099-11-01T13:01:00Z",
  );
  expect(take().props.confirming).toBe(false);
  expect(take().props.error).toBe("Todavía no.");
});

it("answers a hand-over offer", async () => {
  world.parts = {
    ...noParts(),
    relay: {
      hasController: true,
      isMe: false,
      takenAt: null,
      silentSeconds: 1,
      lost: false,
      substituteName: null,
      isSubstitute: false,
      offerActive: false,
      offerSecondsLeft: null,
      controlRevoked: false,
      controlRevokedReason: null,
      handover: {
        pending: true,
        toMe: true,
        byMe: false,
        toName: null,
        secondsLeft: 90,
      },
    },
  };
  const screen = await console_();
  await screen.press("Aceptar el control");
  await screen.press("Ahora no");
  expect(world.actions.answerLiveHandover.mock.calls).toEqual([
    [MEETING, "accept"],
    [MEETING, "decline"],
  ]);
});

it("acknowledges a revoked control and reads again", async () => {
  world.parts = {
    ...noParts(),
    relay: {
      hasController: true,
      isMe: false,
      takenAt: null,
      silentSeconds: null,
      lost: false,
      substituteName: null,
      isSubstitute: false,
      controlRevoked: true,
      controlRevokedReason: "faculty",
      handover: {
        pending: false,
        toMe: false,
        byMe: false,
        toName: null,
        secondsLeft: null,
      },
    },
  };
  const screen = await console_();
  const before = reads();
  await screen.press("Entendido");
  expect(world.actions.dismissControlLoss).toHaveBeenCalledWith(MEETING);
  expect(reads()).toBe(before + 1);
});

it("chooses and removes the substitute before the start", async () => {
  const screen = await console_({ status: "ready" });
  const select = () => screen.all((n) => n.type === "select")[0];
  world.actions.readSubstituteCandidates.mockResolvedValue({
    ok: true,
    candidates: [{ userId: uid(41), name: "Beto" }],
  });
  await screen.call(select(), "onFocus");
  expect(textOf(select())).toContain("Beto");
  await screen.call(select(), "onChange", { target: { value: uid(41) } });
  await screen.call(select(), "onChange", { target: { value: "none" } });
  expect(world.actions.setLiveSubstitute.mock.calls).toEqual([
    [MEETING, uid(41)],
    [MEETING, null],
  ]);
});

it("applies the pending program changes, with or without the running activity", async () => {
  world.parts = {
    ...controlling(),
    pendingChanges: {
      pending: true,
      revisionId: uid(60),
      sentByName: "Ana",
      isController: true,
      summary: {
        added: [],
        removed: [],
        reordered: false,
        changed: [],
        currentChanged: true,
        currentRemoved: false,
      },
    },
  };
  const screen = await console_();
  await screen.press("Aplicar sin tocar la actividad en curso");
  await screen.press("Aplicar también a la actividad en curso");
  expect(world.actions.applyLiveChanges.mock.calls).toEqual([
    [MEETING, uid(60), false],
    [MEETING, uid(60), true],
  ]);
});

it("resumes with the chosen activity and minutes, and closes for good only after the box", async () => {
  world.parts = {
    ...noParts(),
    resumeOptions: {
      interrupted: {
        id: uid(10),
        name: "Apertura",
        durationSeconds: 600,
        executedSeconds: 300,
        remainingSeconds: 300,
      },
      pending: [],
    },
  };
  const screen = await console_({ status: "interrupted" });
  const panel = () => [screen.labelled("Reanudar la jornada")];
  const one = (type: string, index = 0) =>
    findAll(panel(), (n) => n.type === type)[index];
  await screen.call(one("select"), "onChange", {
    target: { value: uid(10) },
  });
  await screen.call(one("input"), "onChange", { target: { value: "5" } });
  await screen.press("Reanudar la jornada");
  expect(world.actions.resumeLive).toHaveBeenCalledWith(MEETING, uid(10), 300);
  expect(one("select").props.value).toBe("");
  const closeButton = "Cerrar jornada definitivamente";
  expect(screen.button(closeButton).props.disabled).toBe(true);
  await screen.press(closeButton);
  expect(world.actions.closeInterruptedLive).not.toHaveBeenCalled();
  await screen.call(one("input"), "onChange", { target: { checked: true } });
  await screen.press(closeButton);
  expect(world.actions.closeInterruptedLive).toHaveBeenCalledWith(MEETING);
  expect(screen.button(closeButton).props.disabled).toBe(true);
});

it("asks for the interruption and answers the request", async () => {
  world.parts = controlling();
  const screen = await console_();
  await screen.press("Pedir la interrupción");
  expect(world.actions.interruptLive).toHaveBeenLastCalledWith(
    MEETING,
    "request",
    undefined,
  );
  world.parts = {
    ...controlling(),
    interruption: {
      pending: true,
      requestedByName: "Ana",
      answer: null,
      secondsSinceRequest: 3,
      canConfirm: false,
      isController: true,
    },
  };
  await screen.advance(10_000);
  const panel = () => screen.stubs("InterruptionPanel")[0];
  await screen.call(panel(), "onChoice", "finish");
  expect(panel().props.choice).toBe("finish");
  await screen.call(panel(), "onAct", "answer", "finish");
  expect(world.actions.interruptLive).toHaveBeenLastCalledWith(
    MEETING,
    "answer",
    "finish",
  );
});

it("opens and closes the stage view", async () => {
  const screen = await console_({ canOperate: false });
  const stage = () => screen.all((n) => n.type === "dialog")[0];
  await screen.call(
    screen.all((n) => n.props.className === "live-stage-open")[0],
    "onClick",
  );
  expect(stage().props.className).toBe("live-stage");
  await screen.call(stage(), "onClose");
  expect(stage()).toBeUndefined();
});

// Owner, 28/12/2026: the next activity's button is always in sight on the
// stage; a stray tap is undone with «Volver».
it("the stage shows the button that moves on, without opening anything", async () => {
  const screen = await console_();
  await screen.call(screen.stubs("LiveActionsMenu")[0]!, "onSelect", "stage");
  const stage = screen.all((n) => n.type === "dialog")[0]!;
  const buttons = findAll(
    [stage],
    (n) => n.type === "Button" || n.type === "button",
  ).map((n) => n.props["aria-label"]);
  expect(buttons).toEqual(["Salir de vista escenario", "Siguiente: Prédica"]);
});

it("the stage gives no button to move on while someone else has the control", async () => {
  world.parts = {
    ...noParts(),
    control: { hasController: true, isMe: false, takenAt: null },
    canTake: true,
  };
  const screen = await console_();
  await screen.call(
    screen.all((n) => n.props.className === "live-stage-open")[0]!,
    "onClick",
  );
  const stage = screen.all((n) => n.type === "dialog")[0]!;
  expect(textOf(stage)).toContain("Prédica");
  expect(textOf(stage)).not.toContain("Siguiente:");
});

// 27/12/2026: the control read before the start says «nobody»; it says nothing
// about the live that has just begun.
const ready = {
  status: "ready",
  version: 0,
  activeBlockId: null,
  startedAt: null,
};
const ALARM = "El vivo está sin controlador";

async function started(after: ReturnType<typeof deferred<unknown>>) {
  world.parts = {
    ...noParts(),
    control: { hasController: false, isMe: false, takenAt: null },
    canTake: true,
  };
  const screen = await console_(ready);
  world.actions.operateLive.mockImplementation(async () => {
    world.read.mockReturnValueOnce(after.promise);
    return {
      ok: true,
      snapshot: liveSnapshot.parse({ ...world.snapshot, ...runningNow() }),
    };
  });
  await screen.press("Iniciar reunión");
  await screen.call(screen.stubs("LiveStartConfirm")[0], "onConfirm");
  await screen.settle();
  return screen;
}
const runningNow = () => ({
  status: "running",
  version: 1,
  activeBlockId: uid(10),
  startedAt: "2099-11-01T13:06:00Z",
  serverNow: "2099-11-01T13:06:00Z",
});

it("starting does not raise a false «sin controlador» while the control is read", async () => {
  const after = deferred<unknown>();
  const screen = await started(after);
  expect(screen.nowHeading()).toBe("Apertura");
  expect(screen.text()).not.toContain(ALARM);
  world.parts = controlling();
  after.resolve(answer(runningNow()));
  await screen.settle();
  expect(screen.text()).not.toContain(ALARM);
});

it("still raises «sin controlador» when the server says so after the start", async () => {
  const after = deferred<unknown>();
  const screen = await started(after);
  after.resolve(answer(runningNow()));
  await screen.settle();
  expect(screen.text()).toContain(ALARM);
});

it("while confirming the start, the menu leaves the bar and comes back on cancel", async () => {
  const screen = await console_(ready);
  expect(screen.stubs("LiveActionsMenu")).toHaveLength(1);
  await screen.press("Iniciar reunión");
  expect(screen.stubs("LiveActionsMenu")).toHaveLength(0);
  await screen.call(screen.stubs("LiveStartConfirm")[0], "onCancel");
  expect(screen.stubs("LiveActionsMenu")).toHaveLength(1);
});
