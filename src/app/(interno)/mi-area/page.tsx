import { RereadAfterSave } from "@/components/reread-after-save";
import { CalendarCheck, Layers, Users } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import Link from "next/link";
import { requireAccess } from "@/lib/auth";
import { resendAvailability } from "@/app/(interno)/disponibilidad/actions";
import { AreaPicker } from "@/components/area/area-picker";
import { PendingReviews } from "@/components/area/pending-reviews";
import { Preparation } from "@/components/area/preparation";
import { AreaProposals } from "@/components/area/area-proposals";
import { messages } from "@/components/area/area-messages";
import { TASKS_BLOCKED } from "@/app/(interno)/mi-area/equipo/ready-warning";
import { MeetingBack } from "@/components/meeting/meeting-back";
import { staffingMessages } from "@/lib/staffing/model";
import { PositionsMissing } from "@/components/meeting/positions-missing";
import { MyTeamTour } from "@/components/tour/my-team-tour";
import { WideWrap } from "@/components/team/by-width";
import {
  TeamDeskProvider,
  TeamHeadingActions,
  WhoCanTable,
} from "@/components/team/team-desk";
import { RowIcon, TapList, TapRow } from "@/components/tap-row";
import { loadAreaPage } from "@/lib/area-page-load";

/** Errors of «Usar una formación», which returns here (see `consultFormation`). */
const consultErrors: Record<string, string> = {
  fechas: "La fecha de la reunión ya pasó: no se puede consultar.",
  vacia: "Esa formación no tiene personas.",
  formacion: "Elegí una formación.",
  nadie: "Ya tienen puesto ese día. No hace falta preguntarles.",
  tareas: TASKS_BLOCKED,
};

/**
 * «Equipo»: the next meeting of the team with what is missing, its preparation
 * (tasks, state, indications) and, for the Responsable, the team's own pages.
 */
export const metadata = { title: "Equipo" };
// Remembered for these seconds: coming back is immediate (DESIGN.md).
export const unstable_dynamicStaleTime = 30;

export default async function MyArea({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const params = await searchParams;
  const loaded = await loadAreaPage(a, params);
  if (!loaded)
    return (
      <>
        <div className="page-heading">
          <h1>Equipo</h1>
        </div>
        <EmptyState framed title="Sin equipo asignado" />
      </>
    );
  const {
    ctx,
    privileged,
    programTeamId,
    canPropose,
    inboxFailed,
    pendingReviews,
    areas,
    area,
    teamName,
    member,
    listFailed,
    meeting,
    meetings,
    requestedMissing,
    requestedFailed,
    retryHref,
    responsible,
    waitingRequests,
    prepLink,
    proposalOnly,
    ownProposals,
  } = loaded;
  // CONF-15: a direct look-up; only the app's own messages are ever shown.
  // A saved indication is reported inside its own block, which opens.
  const flagKey = `ok=${params.ok}`;
  const flag =
    Object.hasOwn(messages, flagKey) &&
    !(params.ok === "indicacion" && params.bloque)
      ? flagKey
      : undefined;
  const teamPages = (id: string) => `/mi-area/equipo?area=${id}`;
  // The computer's columns: a meeting whose posts and preparation are theirs.
  const desk = !!meeting && !proposalOnly && !listFailed;
  const screen = (
    <>
      <RereadAfterSave />
      <div className="page-heading" data-desk-heading>
        <div>
          <h1>{area.name}</h1>
          {privileged && (
            <p className="muted">
              Ves todos los equipos porque sos{" "}
              {ctx?.admin ? "Admin" : "Coordinador de reunión"}.
            </p>
          )}
        </div>
        {desk && (
          <TeamHeadingActions
            onRemind={resendAvailability}
            areas={areas}
            area={area.id}
            meetings={meetings}
            meeting={meeting.id}
          />
        )}
      </div>
      {flag && (
        <p role="status" className="notice mi-area-flash">
          {messages[flag]}
        </p>
      )}
      {params.error && (
        <p role="alert" className="notice error">
          {params.error === "motivo"
            ? "Escribí el motivo (hasta 300 letras)."
            : params.error === "revision"
              ? "Elegí a quién reasignar la tarea, o usá «Quitar de la tarea»."
              : params.error === "confirmar"
                ? "Confirmá el cambio para continuar."
                : params.error === "conflicto"
                  ? staffingMessages.conflicto
                  : Object.hasOwn(consultErrors, params.error)
                    ? consultErrors[params.error]
                    : "No se pudo completar la acción. Puede que ya no tengas permiso o que la reunión se haya cerrado."}
        </p>
      )}
      {inboxFailed && (
        <p role="alert" className="notice error">
          No se pudieron cargar los borradores por aprobar. Reintentá.
        </p>
      )}
      {responsible && meeting && !proposalOnly && !listFailed && (
        <MyTeamTour startNow={params.recorrido === "1"} />
      )}
      <PendingReviews reviews={pendingReviews} />
      {listFailed ? (
        <section className="panel">
          <p className="notice error" role="alert">
            No se pudieron cargar las reuniones. Reintentá.
          </p>
          <Link className="button button-outline" href={retryHref}>
            Reintentar
          </Link>
        </section>
      ) : meetings.length === 0 && !requestedMissing && !requestedFailed ? (
        <>
          <EmptyState title="No hay próximas reuniones para preparar" />
          {areas.length > 1 && (
            <section className="panel area-team-panel">
              <nav aria-label="Equipos">
                <ul className="area-team-list">
                  {areas.map((x) => (
                    <li key={x.id}>
                      <Link
                        href={`/mi-area?area=${x.id}`}
                        className="area-team-link"
                        aria-current={x.id === area.id ? "page" : undefined}
                      >
                        {x.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            </section>
          )}
        </>
      ) : (
        <>
          {/* Came from «Lo que falta»: one tap back to where they were. */}
          {meeting &&
            (params.volver === "inicio" || params.volver === "reunion") && (
              <MeetingBack
                id={meeting.id}
                volver={params.volver}
                date={meeting.date}
              />
            )}
          {requestedMissing && (
            <p role="alert" className="notice error">
              No encontramos esa reunión o no tenés permiso para abrirla.
            </p>
          )}
          {requestedFailed && (
            <p role="alert" className="notice error">
              No pudimos cargar esa reunión.{" "}
              <Link className="link-action" href={retryHref}>
                Reintentar
              </Link>
            </p>
          )}
          <WideWrap className="team-desk">
            {meeting && !proposalOnly ? (
              <PositionsMissing
                access={a}
                meeting={meeting}
                teamId={area.id}
                teamName={teamName}
                member={member}
                responsible={responsible}
                assigned={params.ok === "asignado" ? params.puesto : undefined}
                busyPerson={params.ok === "cruce" ? params.persona : undefined}
                picker={
                  <AreaPicker
                    areas={areas}
                    area={area.id}
                    meetings={meetings}
                    meeting={meeting.id}
                  />
                }
              />
            ) : (
              <AreaPicker
                areas={areas}
                area={area.id}
                meetings={meetings}
                meeting={meeting?.id}
              />
            )}
            {meeting &&
              proposalOnly &&
              (ownProposals ? (
                <AreaProposals
                  meeting={meeting.id}
                  team={area.id}
                  proposals={ownProposals}
                  canPropose
                />
              ) : (
                <p className="notice error" role="alert">
                  No se pudo cargar tu equipo. Reintentá.
                </p>
              ))}
            {meeting && !proposalOnly && (
              <Preparation
                client={a.client}
                orgId={a.orgId}
                meeting={meeting.id}
                team={area.id}
                production={ctx?.programLevel === "responsible"}
                canPropose={canPropose && area.id !== programTeamId}
                prepLink={prepLink}
                savedBlock={
                  params.ok === "indicacion" ? params.bloque : undefined
                }
                whoCan={<WhoCanTable />}
              />
            )}
          </WideWrap>
        </>
      )}
      {(responsible || ctx?.admin) && (
        <>
          <h2 className="section-heading">El equipo</h2>
          <TapList label="El equipo">
            <TapRow
              href={teamPages(area.id)}
              lead={<RowIcon icon={Users} />}
              title="Personas"
              detail={
                waitingRequests
                  ? `${waitingRequests} ${waitingRequests === 1 ? "pedido espera" : "pedidos esperan"} respuesta`
                  : "Sumar, quitar y qué hace cada una"
              }
            />
            <TapRow
              href={`${teamPages(area.id)}&tab=disponibilidad`}
              title="Disponibilidad"
              lead={<RowIcon icon={CalendarCheck} />}
              detail="Preguntar y ver quién puede"
            />
            {/* Only the Responsable can keep them. */}
            {responsible && (
              <TapRow
                href={`${teamPages(area.id)}&tab=formaciones`}
                title="Formaciones"
                lead={<RowIcon icon={Layers} />}
                detail="Guardar grupos de siempre"
              />
            )}
          </TapList>
        </>
      )}
    </>
  );
  return desk ? (
    <TeamDeskProvider
      team={area.id}
      after={meeting.date}
      teamName={teamName}
      shown={area.name}
      meetingId={meeting.id}
    >
      {screen}
    </TeamDeskProvider>
  ) : (
    screen
  );
}
