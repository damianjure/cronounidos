import Link from "next/link";
import { canShareProgram, loadMeetingNav } from "@/lib/meeting-nav";

/** «Compartir programa» for a menu that already exists (the editor's). */
export async function ShareProgramLink({ id }: { id: string }) {
  const outcome = await loadMeetingNav(id);
  if (outcome.kind !== "loaded" || !canShareProgram(outcome.data)) return null;
  return (
    <Link className="button button-ghost" href={`/cronograma/${id}/compartir`}>
      Compartir programa
    </Link>
  );
}
