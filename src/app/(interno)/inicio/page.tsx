import { RetryNotice } from "@/components/retry-notice";
import { RereadAfterSave } from "@/components/reread-after-save";
import Link from "next/link";
import { Plus } from "lucide-react";
import { appPath } from "@/lib/app-path";
import { Button } from "@/components/ui/button";
import { requireAccess } from "@/lib/auth";
import { resumeMemberLink } from "@/lib/auth-pages";
import { AccountSync } from "@/components/inicio/account-sync";
import { SUMMARY_ROWS } from "@/lib/list-cuts";
import { AssignmentDates } from "@/components/inicio/assignment-card";
import { ResponseCard } from "@/components/inicio/response-card";
import { InvitationResults } from "@/components/invitation-results";
import { WelcomeTour } from "@/components/tour/welcome-tour";
import { RehearsalInvites } from "@/components/rehearsal-invites";
import { FirstStepsFold } from "@/components/inicio/after-folds";
import { HomeNotices } from "@/components/inicio/home-notices";
import {
  HomeDesk,
  HomeLater,
  HomeMonth,
  HomeSongs,
  HomeToday,
  HomeWeek,
} from "@/components/inicio/home-desk";
import { HomeNow } from "@/components/inicio/home-now";
import { HomeTodo } from "@/components/inicio/home-todo";
import { PendingView } from "@/components/inicio/pending-view";
import { earlySession } from "@/lib/early-session";
import { loadHome, startHomeReads } from "@/lib/home-load";
import { buildHome } from "@/lib/home-view";
export const metadata = { title: "Inicio" };
// Remembered for these seconds: coming back is immediate (DESIGN.md).
export const unstable_dynamicStaleTime = 30;

export default async function Dashboard({
  searchParams,
}: {
  searchParams?: Promise<{
    oferta?: string;
    responsable?: string;
    ensayo?: string;
    pendientes?: string;
    /** The meeting just answered from «Te toca» (see AnsweredLine). */
    respondido?: string;
    /** An answer given on Inicio that could not be saved. */
    fallo?: string;
    /** The outcome of an availability answer given on Inicio. */
    consulta?: string;
    /** «Más › Ayuda» opens the welcome tour. */
    recorrido?: string;
  }>;
}) {
  const query = await searchParams;
  const showingAll = query?.pendientes === "1";
  // Started while the access is still being checked; used only once it passed.
  const early = await earlySession();
  const started = early ? startHomeReads(early) : undefined;
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  await resumeMemberLink();
  const home = await buildHome(
    access,
    // Only what was read for the very account that was let in.
    await loadHome(
      access,
      showingAll,
      early?.userId === access.user.id ? started : undefined,
    ),
    query,
    showingAll,
  );
  const {
    invitations,
    pendingRequests,
    requestsFailed,
    canEdit,
    canAdmin,
    greeting,
    staff,
    ahora,
    ahoraShown,
    assignmentsFailed,
    upcomingFailed,
    listedAssignments,
    nearby,
    foldedMeetings,
    serves,
    showDates,
    showSetup,
    welcomeRole,
    welcomeOffer,
    foldSteps,
    steps,
    setup,
    personal,
    today,
    emphasized,
    ownMeetings,
    cardMeetingId,
  } = home;
  // Invitations to a rehearsal, to a team and to be its Responsable.
  const { proposals, offers, accepted, count: invitationCount } = invitations;
  // Under «Ahora» another card keeps what asks for an answer reachable.
  const responses =
    ahora === "respond" ? (
      <ResponseCard
        invitationCount={invitationCount}
        proposals={proposals}
        offers={offers}
        accepted={accepted}
        requests={staff ? [] : pendingRequests}
      >
        <RehearsalInvites
          invites={invitations.rehearsals}
          inCard
          lead={!proposals.length && !offers?.length}
        />
      </ResponseCard>
    ) : null;
  if (showingAll) {
    return (
      <>
        <AccountSync />
        <PendingView {...home} />
      </>
    );
  }
  return (
    <HomeDesk staff={staff} meetingId={cardMeetingId}>
      <RereadAfterSave />
      <AccountSync />
      <InvitationResults query={query} />
      <div className="page-heading">
        <div>
          {greeting && (
            <p className="muted inicio-greeting">Hola, {greeting}</p>
          )}
          <h1>Inicio</h1>
          <HomeToday today={today} />
        </div>
        {(canEdit || canAdmin) && (
          <Button
            asChild
            variant={staff && !ahoraShown ? "default" : "outline"}
          >
            <Link href="/cronograma/nueva?volver=inicio">
              {staff && !ahoraShown && <Plus size={18} aria-hidden="true" />}
              Crear reunión
            </Link>
          </Button>
        )}
      </div>
      {staff && <HomeWeek today={today} />}
      <HomeNotices {...home} query={query} />
      {welcomeRole && (
        <WelcomeTour
          role={welcomeRole}
          offer={welcomeOffer}
          startNow={query?.recorrido === "1"}
        />
      )}
      <div className="home-columns">
        {ahoraShown && <HomeNow {...home} responses={responses} />}
        {requestsFailed && (
          <section className="panel empty" role="alert">
            <h2>No se pudo cargar</h2>
            <p className="muted">No pudimos cargar tus pedidos.</p>
            <form action={appPath("/inicio")} method="get">
              <Button type="submit">Reintentar</Button>
            </form>
          </section>
        )}
        <div className="home-below">
          {!staff && emphasized && <HomeSongs meetingId={emphasized.id} />}
          <HomeTodo {...home} responses={responses} />
          {assignmentsFailed && !showingAll && (
            <RetryNotice text="No se pudieron cargar tus asignaciones. Reintentá." />
          )}
          {staff && <HomeLater />}
          {showDates && (
            <AssignmentDates
              assignments={listedAssignments}
              meetings={nearby.slice(0, SUMMARY_ROWS)}
              moreMeetings={
                foldedMeetings.length > Math.min(nearby.length, SUMMARY_ROWS)
                  ? foldedMeetings.length
                  : 0
              }
              failed={upcomingFailed}
              days={serves}
              showCalendar={!assignmentsFailed}
              respond={staff}
            />
          )}
          {!staff && <HomeMonth today={today} meetings={ownMeetings} />}
        </div>
        {showSetup && (
          <section className="inicio-group" aria-labelledby="despues-title">
            <h2 id="despues-title" className="inicio-group-title">
              Después
            </h2>
            <FirstStepsFold
              steps={foldSteps}
              total={steps.length - (setup.length - foldSteps.length)}
              personal={personal}
            />
          </section>
        )}
      </div>
    </HomeDesk>
  );
}
