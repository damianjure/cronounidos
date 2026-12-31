"use client";
import Link from "next/link";
import { createContext, useContext, type ReactNode } from "react";
import { Bell, Check, HelpCircle, Minus, X } from "lucide-react";
import { AreaPicker } from "@/components/area/area-picker";
import { Avatar } from "@/components/avatar";
import { DeskBand, useWide } from "@/components/meeting/meeting-desk";
import { StatusPill } from "@/components/status-pill";
import { SubmitButton } from "@/components/submit-button";
import { useDeskRead } from "@/components/use-desk-read";
import { initials } from "@/lib/avatar";
import { weekdayDateLabel } from "@/lib/date-label";
import type { DeskMeeting } from "@/lib/meeting-desk";
import {
  bandBlocks,
  ownFirst,
  teamSentence,
  timesLabel,
  whoRows,
  type Cell,
  type WhoCan,
} from "@/lib/team-desk";
import type { TeamDesk } from "@/lib/team-desk-load";

const Desk = createContext<{
  team: string;
  teamName: string;
  /** The team as the screen names it. */
  shown: string;
  read: TeamDesk | "failed" | null;
  meeting: DeskMeeting | "failed" | null;
}>({ team: "", teamName: "", shown: "", read: null, meeting: null });

/** One read of each for the whole screen; a phone never asks for them. */
export function TeamDeskProvider({
  team,
  teamName,
  shown,
  meetingId,
  after,
  children,
}: {
  team: string;
  teamName: string;
  /** The team as the screen names it. */
  shown: string;
  meetingId: string;
  /** Day of the chosen meeting. */
  after: string;
  children: ReactNode;
}) {
  const wide = useWide();
  const read = useDeskRead<TeamDesk>(
    wide ? `/api/equipo/${team}?desde=${after}` : null,
  );
  const meeting = useDeskRead<DeskMeeting>(
    wide ? `/api/reuniones/${meetingId}` : null,
  );
  return (
    <Desk.Provider value={{ team, teamName, shown, read, meeting }}>
      {children}
    </Desk.Provider>
  );
}

/** The picker and the reminder, in the row of the title. */
export function TeamHeadingActions({
  onRemind,
  ...picker
}: Parameters<typeof AreaPicker>[0] & {
  /** Passed by the server page, so this file pulls in no server module. */
  onRemind: (form: FormData) => Promise<void>;
}) {
  const wide = useWide();
  const { team, read } = useContext(Desk);
  const remind = read && read !== "failed" ? read.remind : null;
  if (!wide) return null;
  return (
    <>
      <AreaPicker key={`${picker.area}-${picker.meeting}`} {...picker} />
      {remind && (
        <form action={onRemind} className="desk-heading-end">
          <input type="hidden" name="teamId" value={team} />
          {remind.dates.map((date) => (
            <input key={date} type="hidden" name="date" value={date} />
          ))}
          <input type="hidden" name="reached" value={remind.count} />
          <SubmitButton
            pendingText="Enviando…"
            title="Recordar a quienes no dijeron si pueden"
          >
            <Bell size={18} aria-hidden="true" />
            Recordar a {remind.count}
          </SubmitButton>
        </form>
      )}
    </>
  );
}

/** Inside the dark card: how many confirmed and the team's part in time. */
export function TeamBand({
  meeting,
  team,
  member,
  confirmed,
  total,
}: {
  meeting: string;
  /** Name the programme uses for the team. */
  team: string;
  member: boolean;
  confirmed: number | null;
  total: number;
}) {
  const wide = useWide();
  const { meeting: read, shown } = useContext(Desk);
  if (!wide) return null;
  const program = read && read !== "failed" ? read : null;
  return (
    <div className="team-band">
      <div className="team-band-head">
        <div>
          {confirmed !== null && (
            <p className="team-band-total">
              {total
                ? `${confirmed} de ${total} confirmados`
                : "Sin puestos requeridos"}
            </p>
          )}
          {program && (
            <p>
              {teamSentence(
                program.blocks,
                team,
                program.end,
                member,
                shown || team,
              )}
            </p>
          )}
          {read === "failed" && <p>No se pudo cargar el programa.</p>}
        </div>
        <Link
          className="button button-primary"
          href={`/cronograma/${meeting}/ver`}
        >
          Abrir reunión
        </Link>
      </div>
      {program && program.blocks.length > 0 ? (
        <DeskBand
          blocks={bandBlocks(program.blocks, team)}
          end={program.end}
          whole={false}
        />
      ) : (
        read === null && (
          <div className="team-band-loading" role="status">
            <span className="visually-hidden">Cargando el programa</span>
          </div>
        )
      )}
    </div>
  );
}

export type DeskPostRow = {
  key: string;
  /** Target of «#puesto-…» links. */
  anchor?: string;
  /** Null: nobody holds it. */
  person: string | null;
  role: string;
  detail?: string;
  state: "ok" | "wait" | "unsure" | "bad" | "new" | "empty" | "optional";
  action?: ReactNode;
  tour?: string;
};

const PILLS = {
  ok: ["ok", "check", "Confirmó"],
  wait: ["warn", "clock", "Sin responder"],
  unsure: ["warn", "clock", "Aún no lo sé"],
  bad: ["bad", "x", "No puede"],
  new: ["neutral", "clock", "Sin publicar"],
} as const;

/** Every post of the team in one list, with the controls a phone offers. */
export function TeamPosts({ rows }: { rows: DeskPostRow[] }) {
  return (
    <ul className="team-desk-rows">
      {rows.map((row) => {
        const pill =
          row.state in PILLS && PILLS[row.state as keyof typeof PILLS];
        const [first, ...rest] = (row.person ?? "").split(" ");
        return (
          <li
            key={row.key}
            id={row.anchor}
            data-tour={row.tour}
            data-state={row.state}
          >
            {row.person ? (
              <Avatar size="sm" initials={initials(first, rest.join(" "))} />
            ) : (
              <span className="team-desk-vacant" aria-hidden="true" />
            )}
            <span>
              <strong>{row.person ?? "Sin nadie"}</strong>
              <small>{row.role}</small>
              {row.detail && <small>{row.detail}</small>}
            </span>
            {/* Replace the action when a post changes tour steps, so the
                guide can advance from assigning to checking the response. */}
            <span className="team-desk-end" key={row.tour}>
              {pill && (
                <StatusPill tone={pill[0]} icon={pill[1]}>
                  {pill[2]}
                </StatusPill>
              )}
              {row.action}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

const CELLS: Record<Cell, [typeof Check, string]> = {
  yes: [Check, "puede"],
  no: [X, "no puede"],
  pending: [HelpCircle, "sin responder"],
  none: [Minus, "sin preguntar"],
};
const and = new Intl.ListFormat("es-AR", { type: "conjunction" });

/** «Quién puede» on the next dates, one row per person. */
const dayOf = (date: string) => Number(date.slice(8));

function WhoRows({
  dates,
  people,
}: {
  dates: string[];
  people: WhoCan["people"];
}) {
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">
            <span className="visually-hidden">Persona</span>
          </th>
          {dates.map((date) => (
            <th key={date} scope="col" title={weekdayDateLabel(date)}>
              <span aria-hidden="true">{dayOf(date)}</span>
              <span className="visually-hidden">{weekdayDateLabel(date)}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {people.map((person) => (
          <tr key={person.id}>
            <th scope="row">
              {person.name}{" "}
              {timesLabel(person.times) && (
                <small>{timesLabel(person.times)}</small>
              )}
            </th>
            {person.cells.map((cell, i) => {
              const [Icon, said] = CELLS[cell];
              return (
                <td key={dates[i]} data-cell={cell} title={said}>
                  <Icon size={16} aria-hidden="true" />
                  <span className="visually-hidden">{said}</span>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** «Indicaciones»: on a computer the team's own activities lead, open. */
export function TeamBlockList({
  items,
}: {
  items: {
    key: string;
    hasText: boolean;
    saved: boolean;
    children: ReactNode;
  }[];
}) {
  const { teamName, meeting } = useContext(Desk);
  const blocks = meeting && meeting !== "failed" ? meeting.blocks : [];
  return (
    <ul className="member-list">
      {ownFirst(items, blocks, teamName).map((item) => (
        <li key={item.key} id={`bloque-${item.key}`} className="block-fold">
          <details open={item.saved || item.open || undefined}>
            {item.children}
          </details>
        </li>
      ))}
    </ul>
  );
}

export function WhoCanTable() {
  const wide = useWide();
  const { read } = useContext(Desk);
  if (!wide || read === null) return null;
  const who = read === "failed" ? "failed" : read.who;
  // Not theirs to ask.
  if (who === null) return null;
  if (who === "failed")
    return (
      <section className="team-who">
        <h2>Quién puede</h2>
        <p className="notice error" role="alert">
          No se pudo cargar quién puede.
        </p>
      </section>
    );
  if (!who.people.length || !who.dates.length) return null;
  const { asked, unasked } = whoRows(who.people);
  return (
    <section className="team-who" aria-labelledby="team-who">
      <h2 id="team-who">
        Quién puede el {and.format(who.dates.map((d) => String(dayOf(d))))}
      </h2>
      {asked.length > 0 && <WhoRows dates={who.dates} people={asked} />}
      {unasked.length > 0 && (
        <details>
          <summary>{unasked.length} sin preguntar</summary>
          <WhoRows dates={who.dates} people={unasked} />
        </details>
      )}
    </section>
  );
}
