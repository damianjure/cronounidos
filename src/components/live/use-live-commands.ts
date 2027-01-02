"use client";
// Everything the live console asks the server to do, and the state each of
// those asks needs on screen. Every one waits for the previous to finish.
import { useRef, useState } from "react";
import { STALE_MESSAGE, recheckConnection } from "@/lib/connectivity";
import { useKeepFocus } from "@/components/use-keep-focus";
import { sendClientEvent } from "@/lib/client-beacon";
import { runLiveAction } from "@/lib/live/run-action";
import {
  applyLiveChanges,
  closeInterruptedLive,
  dismissControlLoss,
  dismissHandoverOutcome,
  controlLive,
  handOverLive,
  answerLiveHandover,
  interruptLive,
  operateLive,
  resumeLive,
  setLiveSubstitute,
} from "@/lib/live-actions";
import type { useLiveSync } from "./use-live-sync";

type Command =
  "start" | "next" | "next_part" | "previous" | "finish_block" | "close";

export function useLiveCommands({
  meetingId,
  snapshot,
  online,
  control,
  pendingChanges,
  resumeOptions,
  setMessage,
  refresh,
  apply,
  mounted,
  lastReadOk,
}: Pick<
  ReturnType<typeof useLiveSync>,
  | "snapshot"
  | "online"
  | "control"
  | "pendingChanges"
  | "resumeOptions"
  | "setMessage"
  | "refresh"
  | "apply"
  | "mounted"
  | "lastReadOk"
> & { meetingId: string }) {
  const [pending, setPending] = useState(false);
  useKeepFocus(pending);
  const [retrying, setRetrying] = useState(false);
  const [retryNote, setRetryNote] = useState("");
  const [confirmTake, setConfirmTake] = useState(false);
  // Refusal of «Tomar el control», shown next to the button (VIVO-2).
  const [controlError, setControlError] = useState<string | null>(null);
  const [resumeChoice, setResumeChoice] = useState("");
  const [resumeMinutes, setResumeMinutes] = useState("");
  const [closeDayAck, setCloseDayAck] = useState(false);
  const request = useRef<{
    meetingId: string;
    version: number;
    requestId: string;
    command: Command;
  } | null>(null);
  async function operate(command: Command) {
    if (pending || !snapshot || !navigator.onLine) return;
    setPending(true);
    setMessage("");
    // Keep the exact request after an uncertain network failure: retrying cannot
    // advance twice even if the server committed before the response was lost.
    if (
      !request.current ||
      request.current.command !== command ||
      request.current.version !== snapshot.version
    )
      request.current = {
        meetingId: snapshot.meetingId,
        version: snapshot.version,
        requestId: crypto.randomUUID(),
        command,
      };
    const started = performance.now();
    try {
      const result = await operateLive(request.current);
      apply(result, started);
      if (result.ok)
        sendClientEvent("live_advance", {
          area: command,
          meetingId: snapshot.meetingId,
          valueMs: Math.round(performance.now() - started),
        });
      request.current = null;
      // The start gives the control to who pressed it: read it now.
      if (!result.ok || command === "start") await refresh();
    } catch {
      sendClientEvent("live_action_error", {
        area: "transition",
        name: "no_response",
        meetingId: snapshot.meetingId,
      });
      setMessage(STALE_MESSAGE);
      await refresh();
    } finally {
      if (mounted.current) setPending(false);
    }
  }
  // Every live action goes through here: see runLiveAction.
  async function act(
    call: () => Promise<{ ok: true } | { ok: false; message: string }>,
    onOk?: () => void,
  ) {
    setPending(true);
    try {
      const result = await runLiveAction({ call, setMessage, refresh });
      if (result?.ok) onOk?.();
      return result;
    } finally {
      if (mounted.current) setPending(false);
    }
  }
  // «Reintentar conexión»: ask the server again now, without waiting for the
  // next automatic read.
  async function retryConnection() {
    if (retrying) return;
    setRetrying(true);
    setRetryNote("");
    try {
      await recheckConnection();
      await refresh();
      if (!navigator.onLine || !lastReadOk.current)
        setRetryNote("Todavía no hay conexión. Reintentá en unos segundos.");
    } finally {
      if (mounted.current) setRetrying(false);
    }
  }
  async function handOver(userId: string) {
    if (pending || !online || !userId) return;
    await act(() => handOverLive(meetingId, userId));
  }
  async function chooseSubstitute(userId: string) {
    if (pending || !online) return;
    await act(() => setLiveSubstitute(meetingId, userId || null));
  }
  async function answerHandover(answer: "accept" | "decline") {
    if (pending || !online) return;
    await act(() => answerLiveHandover(meetingId, answer));
  }
  async function understoodOutcome() {
    if (pending || !online) return;
    await act(() => dismissHandoverOutcome(meetingId));
  }
  async function changeControl(action: "take" | "release" | "accept") {
    if (pending || !online) return;
    setControlError(null);
    const result = await act(() =>
      controlLive(
        meetingId,
        action,
        action === "take" ? (control?.takenAt ?? null) : undefined,
      ),
    );
    // Only now: closing the question before the answer looked like a cancel.
    setConfirmTake(false);
    if (result && !result.ok) setControlError(result.message);
  }
  async function interrupt(
    action: "request" | "answer" | "confirm" | "cancel",
    choice?: "finish" | "interrupt" | null,
  ) {
    if (pending || !online) return;
    await act(() => interruptLive(meetingId, action, choice));
  }
  async function applyChanges(includeCurrent: boolean) {
    const revisionId = pendingChanges?.revisionId;
    if (pending || !online || !revisionId) return;
    await act(() => applyLiveChanges(meetingId, revisionId, includeCurrent));
  }
  async function understoodLoss() {
    if (pending || !online) return;
    setPending(true);
    try {
      await dismissControlLoss(meetingId);
      await refresh();
    } finally {
      if (mounted.current) setPending(false);
    }
  }
  async function resume() {
    if (pending || !online || !resumeOptions) return;
    const continuing = resumeOptions.interrupted?.id === resumeChoice;
    const minutes = Number(resumeMinutes);
    await act(
      () =>
        resumeLive(
          meetingId,
          resumeChoice && resumeChoice !== "none" ? resumeChoice : null,
          continuing && resumeMinutes !== "" && minutes > 0
            ? Math.round(minutes * 60)
            : null,
        ),
      () => {
        setResumeChoice("");
        setResumeMinutes("");
      },
    );
  }
  async function closeDay() {
    if (pending || !online || !closeDayAck) return;
    await act(
      () => closeInterruptedLive(meetingId),
      () => setCloseDayAck(false),
    );
  }
  return {
    pending,
    retrying,
    retryNote,
    confirmTake,
    setConfirmTake,
    controlError,
    resumeChoice,
    setResumeChoice,
    resumeMinutes,
    setResumeMinutes,
    closeDayAck,
    setCloseDayAck,
    operate,
    retryConnection,
    handOver,
    chooseSubstitute,
    answerHandover,
    understoodOutcome,
    changeControl,
    interrupt,
    applyChanges,
    understoodLoss,
    resume,
    closeDay,
  };
}
