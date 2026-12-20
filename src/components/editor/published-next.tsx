"use client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useFocusIfLost } from "@/components/use-keep-focus";

// F13: what to do right after publishing. It stays until the next edit.
export function PublishedNext({
  meetingId,
  canShare,
}: {
  meetingId: string;
  canShare: boolean;
}) {
  const ref = useFocusIfLost<HTMLDivElement>(true);
  return (
    <div
      ref={ref}
      className="notice published-next"
      role="status"
      tabIndex={-1}
    >
      <p>Cambios publicados.</p>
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
