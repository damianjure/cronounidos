import { RetryNotice } from "@/components/retry-notice";
import type { SupabaseClient } from "@supabase/supabase-js";
import Link from "next/link";
import { MeetingAskCard } from "@/components/availability/meeting-ask";
import { shortDayLabel } from "@/lib/home-emphasis";
import { DateTile } from "@/components/date-tile";
import { InvitationOffers } from "@/components/invitation-offers";
import { RehearsalInvites } from "@/components/rehearsal-invites";
import { RequestItem } from "@/components/requests/request-item";
import { ResponsibleProposals } from "@/components/responsible-proposals";
import { AvailabilityRow } from "@/components/respuestas/availability-row";
import {
  MeetingCard,
  NotLinked,
  ProposalsPanel,
} from "@/components/respuestas/confirm-tab";
import { SwapCard } from "@/components/bandeja/cambio";
import { StepDownCard } from "@/components/bandeja/no-puede-seguir";
import { InboxDesk, InboxPanel } from "@/components/bandeja/inbox-desk";
import {
  FeedbackCard,
  FeedbackHistory,
  type loadFeedbackHistory,
} from "@/components/bandeja/feedback";
import { JoinRequestCard } from "@/components/team-request-inbox";
import { TapList, TapRow } from "@/components/tap-row";
import { EmptyState } from "@/components/empty-state";
import { bandejaList, type BandejaItem } from "@/lib/bandeja";
import { gapTitle, inboxRows } from "@/lib/bandeja-desk";
import { SOURCE_FAILED, type BandejaLoad } from "@/lib/bandeja-load";
import { rejectedLabel } from "@/lib/account-review";
import { pendingReviewNote } from "@/lib/review-inbox";
import { fichaPath } from "@/lib/personas-tabs";
import { meetingsByDay } from "@/lib/respuestas";
import { dateLabel } from "@/lib/date-label";

const rest = (item: BandejaItem) => item.key.slice(item.kind.length + 1);

/** The kinds that ask to accept or confirm something. */
const INVITATIONS: BandejaItem["kind"][] = [
  "turno",
  "reemplazo",
  "invitacion",
  "ensayo",
  "responsable",
];

/**
 * Only the first meeting to answer is drawn open; the next ones, one closed row
 * each, so a long list of turns does not bury what comes after (jueces, 20/12).
 * Consecutive folded turns share one card.
 */
function segments(items: BandejaItem[], firstTurn: BandejaItem | undefined) {
  const out: { folded: boolean; items: BandejaItem[] }[] = [];
  for (const item of items) {
    const folded = item.kind === "turno" && item !== firstTurn;
    const last = out.at(-1);
    if (last && last.folded === folded) last.items.push(item);
    else out.push({ folded, items: [item] });
  }
  return out;
}

/** One thing of the list, drawn by the component that already answers it. */
function Card({
  item,
  load,
  client,
  lead,
  firstTurn,
  noticeId,
  noticeMeetingId,
}: {
  item: BandejaItem;
  load: BandejaLoad;
  client: SupabaseClient;
  /** The first invitation to answer: the only one with a solid button. */
  lead: boolean;
  /** The first pending turn: the one that carries the decline note. */
  firstTurn?: boolean;
  noticeId?: string;
  noticeMeetingId?: string;
}) {
  const id = rest(item);
  const row = (
    href: string,
    title: string,
    detail: string,
    date?: string | null,
  ) => (
    <TapList>
      <TapRow
        href={href}
        title={title}
        detail={date ? `${shortDayLabel(date)} · ${detail}` : detail}
        lead={date ? <DateTile date={date} /> : undefined}
      />
    </TapList>
  );
  switch (item.kind) {
    case "turno": {
      const meeting = load.meetings.find((m) => m.meetingId === id);
      return meeting ? (
        <MeetingCard
          meeting={meeting}
          ownPersonId={load.ownPersonId ?? ""}
          ownName={load.ownName}
          noticeId={
            meeting.meetingId === noticeMeetingId ? noticeId : undefined
          }
          note={!!firstTurn}
          lead={lead}
        />
      ) : null;
    }
    case "reemplazo":
      return (
        <ProposalsPanel
          proposals={load.proposals.filter((p) => p.id === id)}
          lead={lead}
        />
      );
    case "disponibilidad": {
      const ask = load.asks.find((a) => a.meeting_id === id);
      if (ask) return <MeetingAskCard ask={ask} />;
      const request = load.availability.find(
        (r) => `${r.team_id}-${r.date}` === id,
      );
      return request ? <AvailabilityRow request={request} /> : null;
    }
    case "invitacion":
      return (
        <InvitationOffers
          offers={load.offers.filter((o) => o.id === id)}
          accepted={load.offersAccepted}
          volver="avisos"
          lead={lead}
        />
      );
    case "ensayo":
      return (
        <RehearsalInvites
          invites={load.rehearsals.filter((r) => r.invitation_id === id)}
          volver="avisos"
          lead={lead}
        />
      );
    case "responsable":
      return (
        <ResponsibleProposals
          proposals={load.responsible.filter((p) => p.id === id)}
          volver="avisos"
          lead={lead}
        />
      );
    case "pedido": {
      const request = load.requests.find((r) => r.id === id);
      return request ? (
        <ul className="request-cards">
          <RequestItem request={request} folder="me-piden" />
        </ul>
      ) : null;
    }
    case "feedback": {
      const feedback = load.feedback.find((f) => f.id === id);
      return feedback ? (
        <FeedbackCard client={client} request={feedback} />
      ) : null;
    }
    case "cambio": {
      const swap = load.swaps.find((w) => w.notice.id === id);
      return swap ? <SwapCard swap={swap} /> : null;
    }
    case "aprobar": {
      const review = load.reviews.find((r) => r.meetingId === id);
      return review
        ? row(
            `/cronograma/${id}`,
            review.title,
            [
              `Borrador para aprobar${review.submittedBy ? ` · lo envió ${review.submittedBy}` : ""}`,
              pendingReviewNote(review),
              "Abrir el editor",
            ]
              .filter(Boolean)
              .join(" · "),
            review.date,
          )
        : null;
    }
    case "devuelto": {
      const draft = load.returned.find((r) => r.meetingId === id);
      return draft
        ? row(
            `/cronograma/${id}`,
            draft.title,
            [
              "Te devolvieron el borrador",
              draft.reason && `Motivo: ${draft.reason}`,
              "Abrir el editor",
            ]
              .filter(Boolean)
              .join(" · "),
            draft.date,
          )
        : null;
    }
    case "persona": {
      const person = load.people.find((p) => p.id === id);
      if (person?.join)
        return <JoinRequestCard request={person.join} lead={lead} />;
      return person
        ? row(
            `/mi-area/equipo?area=${person.teamId}&tab=personas`,
            person.invitationRetry
              ? `Falta invitar a ${person.personName} a ${person.teamName}`
              : `Piden sumar a ${person.personName} a ${person.teamName}`,
            "Se resuelve en Equipo › Personas",
          )
        : null;
    }
    case "cuenta": {
      const account = load.accounts.find((a) => a.userId === id);
      return account
        ? row(
            fichaPath(account.personId, account.userId),
            `${account.name} quiere entrar`,
            "Cuenta por aprobar · Revisar",
          )
        : null;
    }
    case "vivo": {
      const step = load.stepDowns.find((s) => s.id === id);
      return step ? <StepDownCard step={step} /> : null;
    }
    case "revision": {
      const asked = load.accountReviews.find((a) => a.userId === id);
      return asked
        ? row(
            fichaPath(asked.personId, asked.userId),
            `${asked.name} pidió que revisen su cuenta`,
            [
              asked.email,
              asked.rejectedAt
                ? rejectedLabel(asked.rejectedAt)
                : "Cuenta suspendida",
            ]
              .filter(Boolean)
              .join(" · "),
          )
        : null;
    }
    case "puesto": {
      const gap = load.gaps.find((g) => `${g.meetingId}-${g.teamId}` === id);
      return gap
        ? row(
            `/cronograma/${gap.meetingId}/personas`,
            gapTitle(gap),
            `${gap.teamName} · ${gap.title} · Reemplazar`,
            gap.date,
          )
        : null;
    }
  }
}

/**
 * «Responder»: what waits for the person's word, by meeting date, each thing
 * answered in place with the form it already had. What was answered is folded
 * at the bottom. A part that could not be read says so; the rest still shows.
 */
export function BandejaResponder({
  load,
  client,
  orgId,
  messages = {},
  noticeId,
  noticeMeetingId,
  history,
}: {
  load: BandejaLoad;
  history?: ReturnType<typeof loadFeedbackHistory>;
  client: SupabaseClient;
  orgId: string;
  /** What the last answer said: from `?ok=` and `?error=`. */
  messages?: { ok?: string; error?: string };
  noticeId?: string;
  noticeMeetingId?: string;
}) {
  const items = bandejaList(load);
  const firstTurn = items.find((i) => i.kind === "turno");
  const firstInvitation =
    items.find((i) => INVITATIONS.includes(i.kind)) ??
    // With nothing to accept, the first request to join is what leads.
    items.find((i) => load.people.some((p) => p.join && p.id === rest(i)));
  const clean = load.failed.length === 0;
  // «Ya contestaste»: turns, dates and asks that were already answered.
  const answeredCount =
    load.answered.length +
    load.availabilityAnswered.length +
    load.asksAnswered.length;
  // Anchors for old links: the first card of each kind.
  const firstOf = (kind: BandejaItem["kind"]) =>
    items.find((i) => i.kind === kind);
  const firstDates = firstOf("disponibilidad");
  const firstFeedback = firstOf("feedback");
  const top = (
    <>
      {messages.ok && (
        <p role="status" className="notice">
          {messages.ok}
        </p>
      )}
      {messages.error && (
        <p role="alert" className="notice error">
          {messages.error}
        </p>
      )}
      {load.failed.length > 0 && (
        <RetryNotice
          text={`${load.failed.map((source) => SOURCE_FAILED[source]).join(" ")} Reintentá.`}
        />
      )}
      {!load.ownPersonId && !load.failed.includes("turnos") && <NotLinked />}
    </>
  );
  const foot = (
    <>
      {(firstDates ||
        load.availabilityAnswered.length > 0 ||
        load.asksAnswered.length > 0) && (
        <p className="page-action">
          <Link
            className="button button-outline"
            href="/mi-servicio?tab=disponibilidad"
          >
            Marcar mi disponibilidad
          </Link>
        </p>
      )}
      {load.managesMeeting && (
        <p>
          <Link
            className="button button-outline"
            href={`/cronograma/${load.managesMeeting}/personas`}
          >
            Responder por otras personas
          </Link>
        </p>
      )}
      {answeredCount > 0 && (
        <details
          className="panel bandeja-answered"
          // «Cambiar respuesta» lands here with its meeting: show it at once.
          open={load.answered.some((m) => m.meetingId === noticeMeetingId)}
          id={
            !firstDates &&
            (load.availabilityAnswered.length > 0 ||
              load.asksAnswered.length > 0)
              ? "disponibilidad"
              : undefined
          }
        >
          <summary>Ya contestaste · {answeredCount}</summary>
          {load.asksAnswered.map((ask) => (
            <MeetingAskCard key={ask.meeting_id} ask={ask} />
          ))}
          {load.availabilityAnswered.map((request) => (
            <AvailabilityRow
              key={`${request.team_id}-${request.date}`}
              request={request}
            />
          ))}
          {meetingsByDay(load.answered).map((day) => (
            <div key={day.key} className="respuestas-day">
              <h3 className="notice-day">{day.label}</h3>
              {day.rows.map((meeting) => (
                <div
                  key={meeting.meetingId}
                  id={`bandeja-ya-${meeting.meetingId}`}
                >
                  <MeetingCard
                    meeting={meeting}
                    ownPersonId={load.ownPersonId ?? ""}
                    ownName={load.ownName}
                    noticeId={
                      meeting.meetingId === noticeMeetingId
                        ? noticeId
                        : undefined
                    }
                    note={false}
                  />
                </div>
              ))}
            </div>
          ))}
        </details>
      )}
      <FeedbackHistory
        client={client}
        orgId={orgId}
        sent={load.feedbackSent}
        read={history}
        anchor={!firstFeedback}
      />
    </>
  );
  return (
    <InboxDesk rows={inboxRows(load)} top={top} footer={foot}>
      {segments(items, firstTurn).map((segment) =>
        segment.folded ? (
          <div key={segment.items[0].key} className="fold-list bandeja-folds">
            {segment.items.map((item) => {
              const meeting = load.meetings.find(
                (m) => m.meetingId === rest(item),
              );
              const waiting =
                meeting?.own.filter(
                  (r) => r.status === "pending" || r.status === "unsure",
                ).length ?? 0;
              return (
                <InboxPanel
                  key={item.key}
                  itemKey={item.key}
                  fold={{
                    open: rest(item) === noticeMeetingId,
                    title: meeting?.title,
                    detail: (
                      <>
                        {meeting ? `${dateLabel(meeting.date)} · ` : ""}
                        {meeting?.movedFrom && waiting > 0
                          ? "cambió el día · "
                          : ""}
                        {waiting} por contestar
                      </>
                    ),
                  }}
                >
                  <Card
                    item={item}
                    load={load}
                    client={client}
                    lead={false}
                    noticeId={noticeId}
                    noticeMeetingId={noticeMeetingId}
                  />
                </InboxPanel>
              );
            })}
          </div>
        ) : (
          segment.items.map((item) => (
            <InboxPanel
              key={item.key}
              itemKey={item.key}
              gap={load.gaps.find(
                (g) => `puesto-${g.meetingId}-${g.teamId}` === item.key,
              )}
            >
              <div id={`bandeja-${item.key}`} className="bandeja-item">
                {item === firstDates && <span id="disponibilidad" />}
                {item === firstFeedback && <span id="feedback" />}
                <Card
                  item={item}
                  load={load}
                  client={client}
                  lead={item === firstInvitation}
                  firstTurn={item === firstTurn}
                  noticeId={noticeId}
                  noticeMeetingId={noticeMeetingId}
                />
              </div>
            </InboxPanel>
          ))
        ),
      )}
      {clean && load.ownPersonId && items.length === 0 && (
        <EmptyState title="Estás al día" hint="Nada para responder." framed />
      )}
    </InboxDesk>
  );
}
