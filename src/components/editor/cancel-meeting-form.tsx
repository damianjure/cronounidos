"use client";

import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { cancelMeeting } from "@/app/(interno)/cronograma/actions";

export function CancelMeetingForm({
  id,
  version,
}: {
  id: string;
  version: number;
}) {
  const [confirmDialog, confirm] = useConfirm();
  const confirmed = useRef(false);
  return (
    <form
      action={cancelMeeting}
      onSubmit={(event) => {
        if (confirmed.current) {
          confirmed.current = false;
          return;
        }
        event.preventDefault();
        const form = event.currentTarget;
        void confirm({
          title: "¿Cancelar esta reunión?",
          description:
            "Dejará de verse en la agenda pública. Se conserva el historial y no se puede deshacer.",
          confirmLabel: "Cancelar reunión",
          cancelLabel: "Volver",
        }).then((ok) => {
          if (!ok) return;
          confirmed.current = true;
          form.requestSubmit();
        });
      }}
    >
      <input type="hidden" name="meetingId" value={id} />
      <input type="hidden" name="version" value={version} />
      <Button variant="danger">Cancelar reunión</Button>
      {confirmDialog}
    </form>
  );
}
