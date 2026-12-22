import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { loadMeetingNav } from "@/lib/meeting-nav";
import {
  MeetingStatePill,
  meetingState,
} from "@/components/meeting/meeting-heading";
import { loadShareProgram } from "@/lib/share-program/server";
import { ShareProgram } from "@/components/share-program/share-program";
import "@/components/share-program/share-program.css";
export const metadata = { title: "Compartir programa" };

export default async function ShareProgramPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  // Who sees the meeting but may not share it goes to the program; a meeting
  // that is not visible (or not there) keeps ending in «not found» below.
  const outcome = await loadMeetingNav(id);
  if (outcome.kind === "loaded" && !outcome.data.canShare)
    redirect(`/cronograma/${id}/ver`);
  const state = await loadShareProgram(id);
  const title = state.kind === "ready" ? state.program.title : state.title;
  return (
    <div className="share-program-page">
      <Link className="back-link no-print" href={`/cronograma/${id}/ver`}>
        <ChevronLeft size={18} aria-hidden="true" />
        Volver al cronograma
      </Link>
      <div className="page-heading no-print">
        <div>
          <h1>Compartir programa</h1>
          <p className="meeting-meta">
            <span>{title}</span>
            {outcome.kind === "loaded" && (
              <MeetingStatePill {...meetingState(outcome.data)} />
            )}
          </p>
        </div>
      </div>
      {state.kind === "ready" ? (
        <ShareProgram program={state.program} hasDraft={state.hasDraft} />
      ) : (
        <p className="notice">
          {state.kind === "cancelled"
            ? "La reunión está cancelada: no hay programa para compartir."
            : "Esta reunión todavía no tiene una versión publicada. Publicá el cronograma para poder generar el PDF."}
        </p>
      )}
    </div>
  );
}
