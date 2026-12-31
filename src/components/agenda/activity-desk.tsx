"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { useActivityTone } from "@/components/activity-capsule";
import {
  AgendaItemBody,
  AgendaParts,
  AgendaReady,
} from "@/components/agenda/agenda-view";
import { DeskBand } from "@/components/meeting/meeting-desk";
import { StatusPill } from "@/components/status-pill";
import { TeamAvatar } from "@/components/team-avatar";
import { useDeskRead } from "@/components/use-desk-read";
import {
  activityLine,
  answerChip,
  chooseActivity,
  songWithKey,
  type ActivityExtras,
} from "@/lib/agenda/activity-desk";
import {
  blockEditHref,
  freeTimeLabel,
  programSpan,
  sectionRange,
  type AgendaBlock,
  type AgendaSection,
} from "@/lib/agenda/model";
import { initials } from "@/lib/avatar";
import { minutesLabel } from "@/lib/live/model";
import { deskBlocks } from "@/lib/meeting-desk";

const label = (b: AgendaBlock) => (b.free ? freeTimeLabel(b.name) : b.name);

/**
 * The meeting seen from inside on a computer (owner, 31/12/2026): the programme
 * drawn as time, the activities at the left and the chosen one beside them.
 * Drawn only there; the filter and its rules belong to `ScopedAgenda`.
 */
export function ActivityDesk({
  blocks,
  folded,
  hideEmpty,
  whole,
  meetingId,
  editHref,
  readiness,
  draft = false,
  children,
}: {
  blocks: AgendaBlock[];
  folded?: { ids: ReadonlySet<string>; note: string };
  hideEmpty: boolean;
  whole: boolean;
  meetingId: string;
  editHref?: string;
  readiness?: boolean;
  /** A draft its reader only sees as a programme: no answers, no keys. */
  draft?: boolean;
  /** The filter and what it says, at the top of the list. */
  children: ReactNode;
}) {
  // The address is the only memory of the choice, so coming back finds it.
  const query = useSearchParams();
  const chosen = chooseActivity(
    blocks,
    query.get("actividad") ?? query.get("block"),
    folded?.ids,
  );
  const extras = useDeskRead<ActivityExtras>(
    draft ? null : `/api/reuniones/${meetingId}/actividades`,
  );
  const tone = useActivityTone();
  const band = deskBlocks(blocks);
  const pick = (id: string) => {
    const url = new URL(location.href);
    url.searchParams.set("actividad", id);
    history.replaceState(null, "", url);
  };
  return (
    <div className="meet-desk">
      {band.length > 0 && (
        <div className="desk-ink">
          <DeskBand
            blocks={band}
            end={programSpan(blocks)?.end ?? null}
            whole={whole}
          />
        </div>
      )}
      <div className="work-desk meet-columns" data-fill>
        <div className="work-pane" data-list>
          {children}
          <AgendaReady blocks={blocks} show={readiness || !!editHref} />
          <ol className="meet-list" aria-label="Actividades del programa">
            {blocks.map((b, i) =>
              b.header ? (
                <li key={b.id} className="agenda-section">
                  <strong>{b.name}</strong>
                  <span className="muted">{sectionRange(blocks, i)}</span>
                </li>
              ) : folded?.ids.has(b.id) ? (
                <li key={b.id} className="meet-folded muted">
                  <time>{b.start}</time>
                  <span>
                    {label(b)} · {folded.note}
                  </span>
                </li>
              ) : (
                <li key={b.id}>
                  <button
                    type="button"
                    className="work-row"
                    aria-current={chosen?.id === b.id ? "true" : undefined}
                    onClick={() => pick(b.id)}
                  >
                    <time>{b.start}</time>
                    <span
                      className="meet-name"
                      data-team={tone({
                        name: b.name,
                        free: b.free,
                        teams: b.teams.map((t) => t.name),
                      })}
                    >
                      <strong>{label(b)}</strong>
                      {b.relevance && (
                        <small>
                          {b.relevance === "mine" ? "Participás" : "Mi equipo"}
                        </small>
                      )}
                    </span>
                    <span className="meet-minutes">
                      {minutesLabel(b.durationSeconds)}
                    </span>
                  </button>
                </li>
              ),
            )}
          </ol>
          {!blocks.length && !hideEmpty && (
            <p className="empty muted">
              Todavía no hay actividades en este programa.
            </p>
          )}
        </div>
        {chosen && (
          <section className="work-pane" aria-label="Actividad elegida">
            <Activity
              key={chosen.id}
              block={chosen}
              team={tone({
                name: chosen.name,
                free: chosen.free,
                teams: chosen.teams.map((t) => t.name),
              })}
              extras={extras}
              editHref={editHref}
            />
          </section>
        )}
      </div>
    </div>
  );
}

function Activity({
  block,
  team,
  extras,
  editHref,
}: {
  block: AgendaBlock;
  /** The activity's color, for its song keys. */
  team: ReturnType<ReturnType<typeof useActivityTone>>;
  extras: ActivityExtras | "failed" | null;
  editHref?: string;
}) {
  const read = extras === "failed" ? null : extras;
  const answers =
    read && read.answers !== "failed" ? read.answers?.[block.id] : undefined;
  const unread = extras === "failed" || read?.answers === "failed";
  const guests = block.guests ?? [];
  const items = (title: string) =>
    block.sections.find((s) => s.title === title)?.items ?? [];
  const songs = items("Canciones");
  const notes = items("Notas");
  const rest = block.sections.filter(
    (s) => s.title !== "Canciones" && s.title !== "Notas",
  );
  const people = block.people.length + guests.length > 0;
  const content =
    songs.length > 0 ||
    notes.length > 0 ||
    rest.length > 0 ||
    !!block.songsNote ||
    !!block.parts?.length;
  return (
    <>
      <header className="meet-head">
        <div>
          <h2>{label(block)}</h2>
          <p className="muted">{activityLine(block)}</p>
        </div>
        {editHref && (
          <Link
            className="button button-outline"
            href={blockEditHref(editHref, block.id)}
          >
            Editar actividad
          </Link>
        )}
      </header>
      {!people && !content && (
        <p className="muted">Todavía sin responsable ni contenido.</p>
      )}
      <div className="meet-detail">
        {people && (
          <section>
            <h3>Quiénes están</h3>
            {unread && (
              <p className="muted">No se pudieron leer las respuestas.</p>
            )}
            <ul className="meet-rows">
              {block.people.map((person, i) => {
                const answer = answers?.[person.id];
                const chip = answer && answerChip(answer);
                const [first, ...last] = person.name.split(" ");
                return (
                  <li key={`${person.id}-${i}`} className="meet-person">
                    <TeamAvatar
                      size="sm"
                      team={
                        block.teams.find((t) =>
                          t.people.some((p) => p.id === person.id),
                        )?.name
                      }
                      initials={initials(first, last.at(-1) ?? "")}
                    />
                    <span>
                      <strong>{person.name}</strong>
                      <small>{person.role}</small>
                    </span>
                    {chip && (
                      <StatusPill tone={chip.tone} icon={chip.icon}>
                        {chip.label}
                      </StatusPill>
                    )}
                  </li>
                );
              })}
              {guests.map((guest, i) => (
                <li key={`${guest.name}-${i}`} className="meet-person">
                  <TeamAvatar
                    size="sm"
                    team={null}
                    initials={initials(
                      guest.name.split(" ")[0],
                      guest.name.split(" ").slice(1).at(-1) ?? "",
                    )}
                  />
                  <span>
                    <strong>{guest.name}</strong>
                    <small>Invitado{guest.role && ` · ${guest.role}`}</small>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {content && (
          <div>
            {!!block.parts?.length && (
              <section>
                <h3>Partes</h3>
                <AgendaParts parts={block.parts} />
              </section>
            )}
            {(songs.length > 0 || block.songsNote) && (
              <section>
                <h3>Canciones</h3>
                {block.songsNote && <p className="muted">{block.songsNote}</p>}
                {songs.length > 0 && read?.keys === "failed" && (
                  <p className="muted" role="status">
                    No se pudieron leer los tonos.
                  </p>
                )}
                <ol className="meet-rows">
                  {songs.map((song, i) => (
                    <Song
                      key={song.id}
                      number={i + 1}
                      team={team}
                      song={song}
                      keys={read && read.keys !== "failed" ? read.keys : {}}
                    />
                  ))}
                </ol>
              </section>
            )}
            {notes.length > 0 && (
              <section>
                <h3>Indicaciones</h3>
                {notes.map((note) => (
                  <AgendaItemBody key={note.id} item={note} />
                ))}
              </section>
            )}
            {rest.map((section) => (
              <section key={section.title}>
                <h3>{section.title}</h3>
                <ul className="meet-rows">
                  {section.items.map((item) => (
                    <li key={item.id}>
                      <strong>{item.title}</strong>
                      <AgendaItemBody item={item} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function Song({
  number,
  team,
  song,
  keys,
}: {
  number: number;
  team: ReturnType<ReturnType<typeof useActivityTone>>;
  song: AgendaSection;
  keys: Record<string, string>;
}) {
  const { title, key } = songWithKey(song.title, keys);
  return (
    <li className="meet-song">
      <span className="muted">{number}</span>
      <div>
        <strong>{title}</strong>
        <AgendaItemBody item={song} />
      </div>
      {key && (
        <span className="meet-key" data-team={team}>
          <span className="visually-hidden">Tono </span>
          {key}
        </span>
      )}
    </li>
  );
}
