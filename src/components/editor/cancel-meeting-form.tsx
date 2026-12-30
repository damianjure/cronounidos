"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import {
  cancelMeeting,
  readMeetingState,
} from "@/app/(interno)/cronograma/actions";
import { cancelMeetingFacts } from "@/lib/editor/cancel-message";
import { cancelWithRecovery, type CancelOutcome } from "@/lib/editor/recovery";

// Presentational part: what the person sees for each outcome. A cancelled
// meeting, or a failure that must not be repeated blindly, offers no button.
export function CancelMeetingView({
  outcome,
  pending,
  onRequest,
}: {
  outcome: CancelOutcome | null;
  pending: boolean;
  onRequest: () => void;
}) {
  const offerButton = !outcome || (outcome.kind === "failed" && outcome.retry);
  return (
    <div>
      {outcome && (
        <p
          className={outcome.kind === "failed" ? "notice error" : "notice"}
          role={outcome.kind === "failed" ? "alert" : "status"}
        >
          {outcome.message}
        </p>
      )}
      {offerButton && (
        <Button variant="danger" disabled={pending} onClick={onRequest}>
          Cancelar reunión
        </Button>
      )}
    </div>
  );
}

export function CancelMeetingForm({
  id,
  version,
  published,
  past,
  publicLink,
}: {
  id: string;
  version: number;
  /** Only a published meeting has people to tell and a public link. */
  published: boolean;
  /** Its day already passed: the Responsables are not told. */
  past: boolean;
  publicLink?: boolean;
}) {
  const router = useRouter();
  const [confirmDialog, confirm] = useConfirm();
  const [outcome, setOutcome] = useState<CancelOutcome | null>(null);
  const [pending, startTransition] = useTransition();
  const request = async () => {
    const ok = await confirm({
      title: "¿Cancelar esta reunión?",
      description: cancelMeetingFacts({ published, past, publicLink }).map(
        (fact) => <p key={fact}>{fact}</p>,
      ),
      confirmLabel: "Cancelar reunión",
      destructive: true,
      cancelLabel: "Volver",
    });
    if (!ok) return;
    startTransition(async () => {
      const result = await cancelWithRecovery({
        send: () => cancelMeeting({ meetingId: id, version }),
        read: () => readMeetingState(id),
        sentVersion: version,
      });
      setOutcome(result);
      if (result.kind === "cancelled") router.push("/cronograma?cancelled=1");
    });
  };
  return (
    <>
      <CancelMeetingView
        outcome={outcome}
        pending={pending}
        onRequest={() => void request()}
      />
      {confirmDialog}
    </>
  );
}
