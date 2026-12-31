import Link from "next/link";
import type { ReactNode } from "react";
import { TapList, TapRow } from "@/components/tap-row";
import { AvailabilityAsks } from "@/components/inicio/availability-asks";
import { ForYouRows } from "@/components/inicio/todo-rows";
import { MeetingAskCard } from "@/components/availability/meeting-ask";
import { FOR_YOU_LIMIT } from "@/lib/home-groups";
import type { HomeView } from "@/lib/home-view";

/** «Para hacer»: one list for Coordinación and Admin, another for the rest. */
export function HomeTodo({
  staff,
  waitingItems,
  extras,
  dateAsks,
  asks,
  invitationCard,
  rows,
  forYouList,
  askCard,
  responses,
}: Pick<
  HomeView,
  | "staff"
  | "waitingItems"
  | "extras"
  | "dateAsks"
  | "asks"
  | "invitationCard"
  | "rows"
  | "forYouList"
  | "askCard"
> & { responses: ReactNode }) {
  return (
    <>
      {staff && (waitingItems.length > 0 || extras.length > 0) && (
        <section
          className="inicio-group home-todo-list"
          aria-labelledby="para-vos-title"
        >
          <h2 id="para-vos-title" className="inicio-group-title">
            <span>
              Para hacer
              {waitingItems.length > 0 && (
                <span className="muted"> · {waitingItems.length}</span>
              )}
            </span>
          </h2>
          {dateAsks[0] ? (
            <MeetingAskCard ask={dateAsks[0]} home />
          ) : (
            asks[0] && <AvailabilityAsks groups={[asks[0]]} />
          )}
          {invitationCard && responses}
          {rows.length > 0 && (
            <TapList>
              {rows.map((row) => (
                <TapRow
                  key={row.key}
                  href={row.href}
                  lead={<span className="todo-count">{row.count}</span>}
                  title={row.title}
                  detail={row.detail}
                  action={row.key === "otras" ? "Ver" : "Responder"}
                />
              ))}
            </TapList>
          )}
          {extras.length > 0 && (
            <>
              {waitingItems.length > 0 && (
                <h3 className="inicio-subtitle">Además</h3>
              )}
              <ForYouRows entries={extras.slice(0, FOR_YOU_LIMIT)} />
              {extras.length > FOR_YOU_LIMIT && (
                <p className="list-action">
                  <Link
                    className="button button-outline"
                    href="/inicio?pendientes=1"
                  >
                    Ver todos los pendientes
                  </Link>
                </p>
              )}
            </>
          )}
        </section>
      )}
      {!staff && (forYouList.total > 0 || askCard) && (
        <section
          className="inicio-group home-todo-list"
          aria-labelledby="para-vos-title"
        >
          <h2 id="para-vos-title" className="inicio-group-title">
            Para hacer
            <span className="inicio-count">
              {forYouList.total + (askCard ? 1 : 0)}
            </span>
          </h2>
          {dateAsks[0] ? (
            <MeetingAskCard ask={dateAsks[0]} home />
          ) : (
            asks[0] && <AvailabilityAsks groups={[asks[0]]} />
          )}
          {forYouList.shown.length > 0 && (
            <ForYouRows entries={forYouList.shown} />
          )}
          {forYouList.more > 0 && (
            <p className="list-action">
              <Link
                className="button button-outline"
                href="/inicio?pendientes=1"
              >
                Ver los {forYouList.total} pendientes
              </Link>
            </p>
          )}
        </section>
      )}
    </>
  );
}
