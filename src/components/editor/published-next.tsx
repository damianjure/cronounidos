"use client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  notifiedText,
  type PublishNotified,
} from "@/lib/editor/publish-preview";
import { useFocusIfLost } from "@/components/use-keep-focus";

// F13: what to do right after publishing. It stays until the next edit.
export function PublishedNext({
  meetingId,
  canShare,
  notified,
}: {
  meetingId: string;
  canShare: boolean;
  /** Absent while it is being read, or if it could not be. */
  notified?: PublishNotified | null;
}) {
  const ref = useFocusIfLost<HTMLDivElement>(true);
  return (
    <div
      ref={ref}
      className="notice published-next"
      role="status"
      tabIndex={-1}
    >
      <p>
        {notified
          ? `Cambios publicados. ${notifiedText(notified)}`
          : "Cambios publicados."}
      </p>
      <div className="meeting-row-actions">
        <Button asChild>
          <Link href={`/cronograma/${meetingId}/ver`}>Ver publicado</Link>
        </Button>
        {canShare && (
          <Button asChild variant="outline">
            <Link href={`/cronograma/${meetingId}/compartir`}>Compartir</Link>
          </Button>
        )}
      </div>
    </div>
  );
}
