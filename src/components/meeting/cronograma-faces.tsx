"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check, Music2 } from "lucide-react";
import { SheetDialog } from "@/components/account-sheet";
import { Avatar } from "@/components/avatar";
import { initials } from "@/lib/avatar";
import type { faceSummary } from "@/lib/cronograma-header";
import { answerChip } from "@/lib/status-chip";
import { weekdayDateLabel } from "@/lib/date-label";
import { teamShortName } from "@/lib/team-short-name";

type Summary = NonNullable<ReturnType<typeof faceSummary>>;
type Team = Summary["teams"][number];

// The card stays short whatever the size of the meeting: a line with the count,
// the teams that still wait as chips (the ones with most missing first), and
// the finished ones folded into one line.
const MAX_CHIPS = 2;
const PILL_TONE = {
  ok: "success",
  warn: "pending",
  bad: "alert",
  neutral: "neutral",
} as const;

function TeamChip({
  team,
  onOpen,
}: {
  team: Team;
  onOpen: (name: string) => void;
}) {
  const short = teamShortName(team.name);
  const full = team.total > 0 && team.confirmed === team.total;
  return (
    <li>
      <button
        type="button"
        className="team-chip"
        data-full={full || undefined}
        aria-haspopup="dialog"
        aria-label={`${team.name}: ${team.confirmed} de ${team.total} confirmaron`}
        onClick={() => onOpen(team.name)}
      >
        {short.icon === "music" ? (
          <>
            <Music2 size={14} aria-hidden="true" />
            <span aria-hidden="true">Música</span>
          </>
        ) : (
          <span aria-hidden="true">{short.text}</span>
        )}
        <b aria-hidden="true">
          {team.confirmed}/{team.total}
        </b>
      </button>
    </li>
  );
}

/**
 * The team coverage of a meeting card (owner, 11/12/2026): «24 de 52
 * confirmaron» with a bar, the teams that still wait as chips and the finished
 * ones in one line. Touching a team opens a sheet with who confirmed and who
 * still waits (read only; «Reemplazar» only goes to the meeting's Personas).
 */
export function CronogramaTeams({
  summary,
  meetingId,
  date,
}: {
  summary: Summary;
  meetingId: string;
  /** The meeting's day, said in the same line as the count (tanda 7). */
  date?: string;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [allWaiting, setAllWaiting] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    const closed = () => setOpen(null);
    node.addEventListener("close", closed);
    return () => node.removeEventListener("close", closed);
  }, []);
  useEffect(() => {
    if (open && dialog.current && !dialog.current.open)
      dialog.current.showModal();
  }, [open]);

  const waiting = summary.teams
    .filter((team) => team.confirmed < team.total)
    .sort((a, b) => b.total - b.confirmed - (a.total - a.confirmed));
  const done = summary.teams.filter((team) => team.confirmed === team.total);
  const chips = allWaiting ? waiting : waiting.slice(0, MAX_CHIPS);
  const hidden = waiting.length - chips.length;
  const cannot = summary.people.filter(
    (p) => p.status === "unavailable",
  ).length;
  const percent = summary.total
    ? Math.round((summary.confirmed / summary.total) * 100)
    : 0;
  const active = summary.teams.find((team) => team.name === open);

  return (
    <div className="team-summary">
      <p className="team-summary-line">
        <span>
          {date && (
            <>
              <time dateTime={date}>{weekdayDateLabel(date)}</time>
              {" · "}
            </>
          )}
          <strong>
            {summary.confirmed} de {summary.total}
          </strong>{" "}
          confirmaron
        </span>
        {/* «Sin respuesta» is what is left of the count; only a decline is news. */}
        {cannot > 0 && (
          <span className="muted">
            {cannot} {cannot === 1 ? "no puede" : "no pueden"}
          </span>
        )}
      </p>
      <div
        className="team-bar"
        role="progressbar"
        aria-label="Personas que confirmaron"
        aria-valuemin={0}
        aria-valuemax={summary.total}
        aria-valuenow={summary.confirmed}
      >
        <i style={{ width: `${percent}%` }} />
      </div>
      {(chips.length > 0 || done.length > 0) && (
        <ul className="team-chips" aria-label="Equipos">
          {chips.map((team) => (
            <TeamChip key={team.name} team={team} onOpen={setOpen} />
          ))}
          {showDone &&
            done.map((team) => (
              <TeamChip key={team.name} team={team} onOpen={setOpen} />
            ))}
          {hidden > 0 && (
            <li>
              <button
                type="button"
                className="team-chip team-chip-more"
                onClick={() => setAllWaiting(true)}
              >
                +{hidden} más
              </button>
            </li>
          )}
          {done.length > 0 && (
            <li>
              <button
                type="button"
                className="team-done"
                aria-expanded={showDone}
                onClick={() => setShowDone(!showDone)}
              >
                <Check size={14} aria-hidden="true" />
                {done.length === 1
                  ? "1 equipo completo"
                  : `${done.length} equipos completos`}
              </button>
            </li>
          )}
        </ul>
      )}
      <SheetDialog
        id={`equipos-${meetingId}`}
        title={
          active
            ? `${active.name} · ${active.confirmed} de ${active.total}`
            : "Equipo"
        }
        dialogRef={dialog}
      >
        {active && (
          <>
            <ul
              className="team-people"
              aria-label={`Personas de ${active.name}`}
            >
              {active.people.map((person) => {
                const chip = answerChip(person.status);
                return (
                  <li key={person.personId} className="team-ring-person">
                    <Avatar
                      url={person.photoUrl}
                      initials={initials("", "", person.name)}
                      size="sm"
                    />
                    <span className="team-ring-name">{person.name}</span>
                    <span className="pill" data-tone={PILL_TONE[chip.tone]}>
                      {chip.label}
                    </span>
                    {person.status === "unavailable" && person.canReplace && (
                      <Link
                        className="team-replace"
                        href={`/cronograma/${meetingId}/personas`}
                      >
                        Reemplazar
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </SheetDialog>
    </div>
  );
}
