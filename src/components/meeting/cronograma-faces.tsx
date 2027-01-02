"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { SheetDialog } from "@/components/account-sheet";
import { useTeamTone } from "@/components/activity-capsule";
import { Avatar } from "@/components/avatar";
import { initials } from "@/lib/avatar";
import type { faceSummary } from "@/lib/cronograma-header";
import { answerChip } from "@/lib/status-chip";
import { teamShortName } from "@/lib/team-short-name";

type Summary = NonNullable<ReturnType<typeof faceSummary>>;
type Team = Summary["teams"][number];

// The card stays short whatever the size of the meeting: a line with the count,
// the teams that still wait as chips (the ones with most missing first), and
// the finished ones folded into one line.
const MAX_CHIPS = 2;
function TeamChip({
  team,
  onOpen,
}: {
  team: Team;
  onOpen: (name: string) => void;
}) {
  const tone = useTeamTone()(team.name);
  const short = teamShortName(team.name);
  const full = team.total > 0 && team.confirmed === team.total;
  return (
    <li>
      <button
        type="button"
        className="team-chip"
        data-full={full || undefined}
        aria-haspopup="dialog"
        onClick={() => onOpen(team.name)}
      >
        {/* How much of the team confirmed: the capsule fills up. */}
        <span className="team-fill" data-team={tone} aria-hidden="true">
          <i
            style={{
              width: `${team.total ? (team.confirmed / team.total) * 100 : 0}%`,
            }}
          />
        </span>
        <span>{short.icon === "music" ? "Música" : short.text}</span>
        <b>
          {team.confirmed}/{team.total}
        </b>
        {/* What is read starts with what is seen; a cut name is said whole. */}
        <span className="visually-hidden">
          {" "}
          puestos confirmados
          {short.text !== team.name && ` de ${team.name}`}
        </span>
      </button>
    </li>
  );
}

/**
 * The team coverage of a meeting row (owner, 11/12/2026): «24 de 52
 * puestos confirmados», the same count as Personas, with a bar (only once somebody confirmed), the teams that still wait as chips and the finished
 * ones in one line. Touching a team opens a sheet with who confirmed and who
 * still waits (read only; «Reemplazar» and «Completar equipo» go to the
 * meeting's Personas).
 */
export function CronogramaTeams({
  summary,
  meetingId,
}: {
  summary: Summary;
  meetingId: string;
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
  const cannot = summary.unavailable;
  const percent = summary.total
    ? Math.round((summary.confirmed / summary.total) * 100)
    : 0;
  const active = summary.teams.find((team) => team.name === open);

  return (
    <div className="team-summary">
      <p className="team-summary-line">
        <span>
          <strong>
            {summary.confirmed} de {summary.total}
          </strong>
          <span className="team-summary-words"> puestos confirmados</span>
        </span>
        {/* «Sin respuesta» is what is left of the count; only a decline is news. */}
        {cannot > 0 && (
          <span className="muted">
            {cannot} {cannot === 1 ? "no puede" : "no pueden"}
          </span>
        )}
      </p>
      {summary.confirmed > 0 && (
        <div
          className="team-bar"
          role="progressbar"
          aria-label="Puestos confirmados"
          aria-valuemin={0}
          aria-valuemax={summary.total}
          aria-valuenow={summary.confirmed}
        >
          <i style={{ width: `${percent}%` }} />
        </div>
      )}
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
            {active.people.length > 0 && (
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
                      <span className="st" data-tone={chip.tone}>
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
            )}
            {active.vacant > 0 && (
              <p className="team-vacant">
                {active.vacant === 1
                  ? "1 puesto sin asignar"
                  : `${active.vacant} puestos sin asignar`}
              </p>
            )}
            {active.vacant > 0 && active.canAssign && (
              <Link
                className="button button-primary"
                href={`/cronograma/${meetingId}/personas#equipo-${active.id}`}
              >
                Completar equipo
              </Link>
            )}
          </>
        )}
      </SheetDialog>
    </div>
  );
}
