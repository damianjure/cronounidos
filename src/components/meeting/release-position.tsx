"use client";
import { useFormStatus } from "react-dom";
import { ConfirmForm } from "@/components/confirm-form";
import { releasePosition } from "@/lib/staffing-actions";
import { BackField } from "./personas-back";

function ReleaseRow() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className="sheet-row"
      disabled={pending}
      aria-busy={pending || undefined}
    >
      {pending ? "Quitando…" : "Quitar del puesto"}
    </button>
  );
}

/** «Quitar del puesto»: asks first, then leaves the post empty. */
export function ReleasePosition({
  meetingId,
  version,
  positionId,
  assignment,
  title,
  note,
}: {
  meetingId: string;
  version: number;
  positionId: string;
  assignment: {
    id: string;
    personName: string;
    status: string;
    respondedAt: string | null;
  };
  /** The post, as the sheet names it. */
  title: string;
  /** What happens with the person: told by the app, by you, or nothing. */
  note: string;
}) {
  return (
    <ConfirmForm
      action={releasePosition}
      confirm={{
        title: `¿Quitar a ${assignment.personName} de ${title}?`,
        description: `El puesto queda vacío.${note && ` ${note}`}`,
        confirmLabel: "Quitar del puesto",
      }}
    >
      <BackField back="personas" />
      <input type="hidden" name="meetingId" value={meetingId} />
      <input type="hidden" name="version" value={version} />
      <input type="hidden" name="positionId" value={positionId} />
      <input type="hidden" name="expected" value={assignment.id} />
      <input type="hidden" name="status" value={assignment.status} />
      <input
        type="hidden"
        name="respondedAt"
        value={assignment.respondedAt ?? ""}
      />
      <ReleaseRow />
    </ConfirmForm>
  );
}
