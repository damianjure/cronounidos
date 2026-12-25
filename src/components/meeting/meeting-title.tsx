import type { ReactNode } from "react";
import { DateTile } from "@/components/date-tile";
import { shortDayLabel } from "@/lib/home-emphasis";
import { minutesLabel } from "@/lib/live/model";

/**
 * Title, hours, series and state of one meeting. On phones it is a card with
 * the date in a tile and the meeting tabs as its base (`19-meeting-card.css`);
 * wider screens print the date in the line and leave out what is `meeting-extra`.
 * Free of server code: the editor draws it too.
 */
export function MeetingTitle({
  title,
  date,
  time,
  end,
  durationSeconds,
  series,
  state,
  full = false,
  children,
}: {
  title: string;
  /** ISO date; empty when this person cannot read it. */
  date: string;
  time?: string;
  end?: string | null;
  /** Said only where there is room for it, never on the phone card. */
  durationSeconds?: number;
  series?: string | null;
  /** The state pill, and the save button where nothing saves by itself. */
  state: ReactNode;
  /** The end and the series show at every width. */
  full?: boolean;
  /** A line between the title and the hours. */
  children?: ReactNode;
}) {
  const extra = full ? undefined : "meeting-extra";
  return (
    <div className="page-heading-title">
      {date && <DateTile date={date} kind="weekday" month />}
      <div>
        <h1>{title}</h1>
        {children}
        <div className="meeting-meta">
          {(date || series) && (
            <span className="meeting-when">
              {date && (
                <time dateTime={date}>
                  <span className="meeting-day">
                    {shortDayLabel(date)}
                    {time ? " · " : ""}
                  </span>
                  {time}
                  {time && end && (
                    <span
                      className={
                        durationSeconds === undefined ? extra : undefined
                      }
                    >
                      –{end}
                    </span>
                  )}
                  {time && end && durationSeconds !== undefined && (
                    <span className="meeting-length">
                      {` · ${minutesLabel(durationSeconds).replaceAll(" ", "\u00a0")}`}
                    </span>
                  )}
                </time>
              )}
              {series && (
                <span className={extra}>
                  {time ? " · " : ""}
                  {series}
                </span>
              )}
            </span>
          )}
          {state}
        </div>
      </div>
    </div>
  );
}
