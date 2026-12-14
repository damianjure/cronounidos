import Link from "next/link";
import { Button } from "@/components/ui/button";

// F13: what to do right after publishing. It stays until the next edit.
export function PublishedNext({
  meetingId,
  canShare,
}: {
  meetingId: string;
  canShare: boolean;
}) {
  return (
    <div className="notice published-next" role="status">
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
