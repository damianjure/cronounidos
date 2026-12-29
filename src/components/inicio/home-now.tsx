import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { FirstMeetingCard } from "@/components/inicio/first-meeting-card";
import { AssignmentCard } from "@/components/inicio/assignment-card";
import {
  NextMeetingCard,
  OpenPostsCard,
  TeamStaffingCard,
} from "@/components/inicio/meeting-cards";
import { emphasisKicker } from "@/lib/home-emphasis";
import type { HomeView } from "@/lib/home-view";

/** «Ahora»: the one thing to look at first. */
export function HomeNow({
  firstRun,
  nextInAhora,
  nextMeeting,
  nextCard,
  canEdit,
  readyAreas,
  totalAreas,
  pendingTeamsHref,
  staff,
  ahora,
  emphasized,
  sameDay,
  turn,
  movedFrom,
  emphasisLinks,
  openPosts,
  staffing,
  staffingMeeting,
  firstResponsible,
  steppedDown,
  answeredNext,
  quiet,
  responses,
}: Pick<
  HomeView,
  | "firstRun"
  | "nextInAhora"
  | "nextMeeting"
  | "nextCard"
  | "canEdit"
  | "readyAreas"
  | "totalAreas"
  | "pendingTeamsHref"
  | "staff"
  | "ahora"
  | "emphasized"
  | "sameDay"
  | "turn"
  | "movedFrom"
  | "emphasisLinks"
  | "openPosts"
  | "staffing"
  | "staffingMeeting"
  | "firstResponsible"
  | "steppedDown"
  | "answeredNext"
  | "quiet"
> & { responses: ReactNode }) {
  return (
    <section className="inicio-group" aria-labelledby="ahora-title">
      <h2 id="ahora-title" className="visually-hidden">
        Ahora
      </h2>
      {firstRun && <FirstMeetingCard card={firstRun} />}
      {!firstRun && nextInAhora && nextMeeting && nextCard && (
        <NextMeetingCard
          meeting={nextMeeting}
          card={nextCard}
          canEdit={canEdit}
          readyAreas={readyAreas}
          totalAreas={totalAreas}
          pendingTeamsHref={pendingTeamsHref}
        />
      )}
      {!staff && ahora === "respond" && responses}
      {emphasized && (
        <AssignmentCard
          assignment={emphasized}
          inline={turn?.inline ?? null}
          turn={turn}
          sameDay={sameDay}
          movedFrom={movedFrom}
          answered={!emphasized.pending}
          links={emphasisLinks}
          emphasis={{
            kicker: emphasisKicker(
              emphasized.date,
              new Date(),
              emphasized.pending,
            ),
          }}
        />
      )}
      {ahora === "open-posts" && <OpenPostsCard posts={openPosts} />}
      {ahora === "team" && staffing && staffingMeeting && (
        <TeamStaffingCard
          meeting={staffingMeeting}
          staffing={staffing}
          teamId={firstResponsible?.teamId}
          steppedDown={steppedDown}
        />
      )}
      {!firstRun && ahora === "prepare-new" && (
        <div className="panel home-step">
          <h3>Prepará la próxima reunión</h3>
          <Button asChild>
            <Link href="/cronograma/nueva?volver=inicio">
              Preparar una reunión
            </Link>
          </Button>
        </div>
      )}
      {ahora === "permissions-failed" && (
        <div className="panel home-step">
          <p className="muted" role="status">
            No pudimos verificar tus permisos. Reintentá.
          </p>
        </div>
      )}
      {!firstRun && ahora === "up-to-date" && !answeredNext && (
        <div className="panel home-step">
          <h3>Estás al día</h3>
          <Button asChild variant="outline">
            <Link href="/cronograma">Ver cronograma</Link>
          </Button>
        </div>
      )}
      {!firstRun && ahora === "up-to-date" && quiet && !answeredNext && (
        <p className="muted" role="status">
          Nada pendiente.
        </p>
      )}
    </section>
  );
}
