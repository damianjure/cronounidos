"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type MouseEvent, type ReactNode } from "react";
import { Mail, MessageCircle, Phone } from "lucide-react";
import { useTeamTone } from "@/components/activity-capsule";
import { StatusPill, ChipPill } from "@/components/status-pill";
import { TeamAvatar } from "@/components/team-avatar";
import { useDeskRead } from "@/components/use-desk-read";
import { shortDateLabel, unpaddedDay } from "@/lib/date-label";
import { accountFlag } from "@/lib/directory-presentation";
import {
  functionNames,
  initialsOf,
  responsibility,
  type LastServed,
  type PersonPanel,
} from "@/lib/people-desk";
import { answerChip, type AnswerStatus } from "@/lib/status-chip";

export type DeskPerson = {
  id: string;
  name: string;
  active: boolean;
  teams: string[];
  roles: string[];
  account: string | null;
};

const weekday = new Intl.DateTimeFormat("es-AR", {
  weekday: "short",
  timeZone: "UTC",
});
const dayLabel = (iso: string) =>
  `${weekday.format(new Date(`${iso}T12:00:00Z`)).replace(".", "")} ${unpaddedDay(iso.slice(8))}`;
const chip = (status: AnswerStatus) => ({
  ...answerChip(status),
  // Third person here: the reader is not the one who answers.
  ...(status === "unsure" && { label: "Aún no sabe" }),
});
const flagsOf = (person: DeskPerson) =>
  [!person.active && "Inactiva", accountFlag(person.account)]
    .filter(Boolean)
    .join(" · ");

/**
 * «Personas» on a computer (owner, 31/12/2026): the filters at the left, the
 * list in the middle and the chosen person at the right. It is only drawn on a
 * computer, so a phone asks for none of these reads.
 */
export function PeopleDesk({
  people,
  rail,
  empty,
}: {
  /** Already filtered and sorted. */
  people: DeskPerson[];
  /** The filters, with each team's figure once it is read. */
  rail: (counts: Record<string, number>) => ReactNode;
  empty: ReactNode;
}) {
  const asked = useSearchParams().get("persona");
  const chosen = people.find((p) => p.id === asked) ?? people[0] ?? null;
  const tone = useTeamTone();
  const [attempt, setAttempt] = useState(0);
  const read = useDeskRead<{
    last: LastServed | null;
    partial: string[];
    counts: Record<string, number>;
  }>(`/api/personas?intento=${attempt}`);
  // Without the read there is no column and no figure: never a made up zero.
  const list = read && read !== "failed" ? read : null;
  const last = list?.last ?? null;

  function choose(event: MouseEvent, id: string) {
    // A new tab opens the person's own screen.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button)
      return;
    event.preventDefault();
    const url = new URL(location.href);
    url.searchParams.set("persona", id);
    history.replaceState(null, "", url);
  }

  return (
    <div className="work-desk people-desk" data-fill="">
      <div className="people-desk-rail">{rail(list?.counts ?? {})}</div>
      <section className="work-pane people-desk-list" data-list="">
        {read === "failed" && (
          <div className="people-desk-note">
            <p>No se pudieron cargar las últimas fechas ni los totales.</p>
            <button
              type="button"
              className="button button-outline"
              onClick={() => setAttempt(attempt + 1)}
            >
              Reintentar
            </button>
          </div>
        )}
        {people.length ? (
          <>
            <div
              className="people-desk-row people-desk-head"
              aria-hidden="true"
            >
              <span>Persona</span>
              <span data-col="team">Equipo</span>
              <span data-col="role">Función</span>
              {last && <span data-col="last">Última vez</span>}
            </div>
            <ul aria-label="Personas del directorio">
              {people.map((person) => {
                const functions = functionNames(person.roles);
                const flags = flagsOf(person);
                const seen = last?.[person.id];
                return (
                  <li key={person.id}>
                    <Link
                      className="work-row people-desk-row"
                      href={`/personas/${person.id}`}
                      prefetch={false}
                      aria-current={
                        person.id === chosen?.id ? "true" : undefined
                      }
                      onClick={(event) => choose(event, person.id)}
                    >
                      <TeamAvatar
                        size="sm"
                        team={person.teams[0]}
                        initials={initialsOf(person.name)}
                      />
                      <span className="people-desk-name">
                        <strong>{person.name}</strong>
                        {flags && (
                          <small className="directory-flag">{flags}</small>
                        )}
                      </span>
                      <span data-col="team" data-team={tone(person.teams[0])}>
                        {person.teams[0] ?? "Sin equipo"}
                        {person.teams.length > 1 &&
                          ` +${person.teams.length - 1}`}
                      </span>
                      <span data-col="role">{functions.join(" · ")}</span>
                      {last && (
                        <span data-col="last">
                          {seen !== undefined && (
                            <>
                              <span className="visually-hidden">
                                Última vez:{" "}
                              </span>
                              {seen === "failed"
                                ? "No cargó"
                                : seen
                                  ? shortDateLabel(seen)
                                  : "—"}
                              {list?.partial.includes(person.id) && (
                                <small className="people-desk-partial">
                                  en tus equipos
                                </small>
                              )}
                            </>
                          )}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          empty
        )}
      </section>
      <section
        className="work-pane people-desk-person"
        aria-label="Persona elegida"
      >
        {chosen && <Chosen key={chosen.id} person={chosen} />}
      </section>
    </div>
  );
}

function Chosen({ person }: { person: DeskPerson }) {
  const [attempt, setAttempt] = useState(0);
  const panel = useDeskRead<PersonPanel>(
    `/api/personas/${person.id}?intento=${attempt}`,
  );
  const functions = functionNames(person.roles);
  const { lead, permissions } = responsibility(person.roles);
  const flags = flagsOf(person);
  const retry = (what: string) => (
    <div className="people-desk-note">
      <p>{what}</p>
      <button
        type="button"
        className="button button-outline"
        onClick={() => setAttempt(attempt + 1)}
      >
        Reintentar
      </button>
    </div>
  );
  const data = panel && panel !== "failed" ? panel : null;
  const contact = data && data.contact !== "failed" ? data.contact : null;
  const dates = data && data.dates !== "failed" ? data.dates : null;
  return (
    <>
      <header className="people-desk-who">
        <TeamAvatar
          team={person.teams[0]}
          initials={initialsOf(person.name)}
          size="sm"
        />
        <div>
          <h2>{person.name}</h2>
          <p className="muted">
            {lead ?? (person.teams.join(" · ") || "Sin equipo")}
          </p>
          {flags && <p className="directory-flag">{flags}</p>}
        </div>
      </header>
      {panel === null && (
        <p className="visually-hidden" role="status">
          Cargando la persona
        </p>
      )}
      {panel === "failed" && retry("No se pudo cargar la persona.")}
      {data?.contact === "failed" && retry("No se pudo cargar el contacto.")}
      {contact && (
        <div className="people-desk-contact">
          {contact.whatsapp ? (
            <a
              className="button button-outline"
              href={contact.whatsapp}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={18} aria-hidden="true" />
              WhatsApp
            </a>
          ) : (
            contact.tel && (
              <a className="button button-outline" href={contact.tel}>
                <Phone size={18} aria-hidden="true" />
                Llamar
              </a>
            )
          )}
          {contact.mail && (
            <a className="button button-outline" href={contact.mail}>
              <Mail size={18} aria-hidden="true" />
              Correo
            </a>
          )}
        </div>
      )}
      {functions.length > 0 && (
        <>
          <h3>Funciones</h3>
          <ul className="people-desk-chips">
            {functions.map((name) => (
              <li key={name}>
                <StatusPill tone="ok" icon="check">
                  {name}
                </StatusPill>
              </li>
            ))}
          </ul>
        </>
      )}
      {data?.dates === "failed" && retry("No se pudieron cargar las fechas.")}
      {dates && (
        <>
          <h3>Próximas fechas{dates.partial && " en tus equipos"}</h3>
          {dates.upcoming.length ? (
            <ul className="people-desk-dates">
              {dates.upcoming.map((meeting) => (
                <li key={meeting.id}>
                  <strong>{dayLabel(meeting.date)}</strong>
                  <span>{meeting.title}</span>
                  <ChipPill chip={chip(meeting.status)} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">
              Sin fechas próximas{dates.partial && " en tus equipos"}.
            </p>
          )}
          <p className="people-desk-times">
            {dates.last ? (
              <>
                <strong>
                  {dates.times} {dates.times === 1 ? "vez" : "veces"} este mes
                  {dates.partial && " en tus equipos"}
                </strong>{" "}
                <span className="muted">
                  la última, {shortDateLabel(dates.last)}
                </span>
              </>
            ) : (
              <span className="muted">
                Sin fechas{dates.partial && " en tus equipos"} en los últimos
                meses.
              </span>
            )}
          </p>
        </>
      )}
      {permissions.length > 0 && (
        <>
          <h3>Permisos</h3>
          <p className="muted">{permissions.join(" · ")}</p>
        </>
      )}
      <Link
        className="button button-outline people-desk-open"
        href={`/personas/${person.id}`}
      >
        Abrir la ficha completa
      </Link>
    </>
  );
}
