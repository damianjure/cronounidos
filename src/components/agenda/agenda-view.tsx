"use client";
import { minutesLabel } from "@/lib/live/model";
import { countLabel } from "@/lib/editor/presentation";
import { missingResponsiblesLabel } from "@/lib/editor/completion";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import {
  ActivityCapsule,
  useActivityTone,
} from "@/components/activity-capsule";
import { DetailSheet, useDetailStack } from "@/components/ui/detail-sheet";
import { useMobileLayout } from "@/components/use-mobile-layout";
import {
  freeTimeLabel,
  agendaReadiness,
  blockEditHref,
  peopleLabel,
  sectionCount,
  sectionRange,
  type AgendaBlock,
  type AgendaSection,
} from "@/lib/agenda/model";
export type AgendaFrame =
  | { kind: "block"; block: AgendaBlock }
  | { kind: "team"; team: AgendaBlock["teams"][number] }
  | { kind: "item"; item: AgendaSection };
export function AgendaView({
  blocks,
  editHref,
  onEdit,
  onOpen,
  hideEmpty = false,
  readiness = false,
  folded,
}: {
  blocks: AgendaBlock[];
  editHref?: string;
  onEdit?: (id: string) => void;
  onOpen?: (id: string) => void;
  /** A caller that already explains why the list is empty (a filter). */
  hideEmpty?: boolean;
  /** «Armado» for who reads every responsible without planning. */
  readiness?: boolean;
  /** V2 · etapa 6: actividades ajenas a la vista, en una línea sin acciones. */
  folded?: { ids: ReadonlySet<string>; note: string };
}) {
  const stack = useDetailStack<AgendaFrame>();
  const mobile = useMobileLayout();
  const tone = useActivityTone();
  const side = !mobile;
  // «Armado» is for whoever plans: the database hides other people's
  // responsibles from members, so their count would read as empty.
  const ready = agendaReadiness(blocks);
  const showReady = (readiness || !!(editHref || onEdit)) && ready.total > 0;
  return (
    <>
      {showReady && (
        <div className="agenda-ready">
          <strong>Armado</strong>
          <span className="agenda-ready-bar" aria-hidden="true">
            <span style={{ width: `${(ready.done / ready.total) * 100}%` }} />
          </span>
          <span className="muted">
            {missingResponsiblesLabel(ready.total - ready.done)}
          </span>
        </div>
      )}
      <div
        className={`agenda-workspace${side && stack.current ? " with-detail" : ""}`}
      >
        <ol className="agenda-list" aria-label="Actividades del cronograma">
          {blocks.map((b, i) =>
            b.header ? (
              <li key={b.id} className="agenda-section">
                <strong>{b.name}</strong>
                <span className="muted">{sectionRange(blocks, i)}</span>
              </li>
            ) : folded?.ids.has(b.id) ? (
              <li key={b.id} className="agenda-folded muted">
                <time>{b.start}</time>
                <span>
                  {b.free ? freeTimeLabel(b.name) : b.name} · {folded.note}
                </span>
              </li>
            ) : (
              <li
                key={b.id}
                className="capsule-row"
                data-team={tone({
                  name: b.name,
                  free: b.free,
                  teams: b.teams.map((t) => t.name),
                })}
              >
                <ActivityCapsule
                  name={b.name}
                  free={b.free}
                  teams={b.teams.map((t) => t.name)}
                  mine={!!b.relevance}
                  seconds={b.durationSeconds}
                />
                <button
                  type="button"
                  className={`agenda-row${b.free ? " is-free" : ""}`}
                  aria-expanded={
                    stack.root?.kind === "block" && stack.root.block.id === b.id
                  }
                  onClick={() => {
                    onOpen?.(b.id);
                    stack.openRoot({ kind: "block", block: b });
                  }}
                >
                  <span>
                    <small className="agenda-when">
                      <time>{b.start}</time>
                      {b.free && b.end ? `–${b.end}` : ""} ·{" "}
                      {minutesLabel(b.durationSeconds)}
                      {b.relevance && (
                        <span className="agenda-tag">
                          {" "}
                          ·{" "}
                          {b.relevance === "mine" ? "Participás" : "Mi equipo"}
                        </span>
                      )}
                    </small>
                    <strong>{b.free ? freeTimeLabel(b.name) : b.name}</strong>
                    <AgendaWho block={b} />
                    {/* With parts, each part already names its songs. */}
                    {!b.parts?.length && !!sectionCount(b, "Canciones") && (
                      <small>
                        ♪{" "}
                        {countLabel(
                          sectionCount(b, "Canciones"),
                          "canción",
                          "canciones",
                        )}
                      </small>
                    )}
                  </span>
                  <ChevronRight size={18} aria-hidden="true" />
                  {!!b.parts?.length && (
                    <span className="agenda-parts">
                      {b.parts.map((part) => (
                        <span className="agenda-part" key={part.key}>
                          <time>{part.start}</time>
                          <span>
                            <strong>{part.title}</strong>
                            {part.person && <small>{part.person}</small>}
                            {part.songs.map((song, n) => (
                              <small key={n}>♪ {song}</small>
                            ))}
                          </span>
                          <small>{minutesLabel(part.durationSeconds)}</small>
                        </span>
                      ))}
                    </span>
                  )}
                </button>
              </li>
            ),
          )}
        </ol>
        {!blocks.length && !hideEmpty && (
          <p className="empty muted">
            Todavía no hay actividades en este cronograma.
          </p>
        )}
        <AgendaDetails
          stack={stack}
          editHref={editHref}
          onEdit={onEdit}
          side={side}
        />
      </div>
    </>
  );
}

/** Who takes part, on one line under the name; nothing to say, no line. */
function AgendaWho({ block: b }: { block: AgendaBlock }) {
  const guests = b.guests ?? [];
  const parallel = sectionCount(b, "Actividades en simultáneo");
  const line = [
    peopleLabel(b.people),
    guests.length &&
      `Invitado: ${guests
        .slice(0, 2)
        .map((g) => g.name)
        .join(", ")}${guests.length > 2 ? ` y ${guests.length - 2} más` : ""}`,
    b.teams.map((t) => t.name).join(", "),
    parallel && `${parallel} en simultáneo`,
  ].filter(Boolean);
  // The dot stays with the word before it, so no line starts with one.
  return line.length > 0 && <small>{line.join("\u00a0· ")}</small>;
}

export function AgendaDetails({
  stack,
  editHref,
  onEdit,
  side = false,
}: {
  side?: boolean;
  stack: ReturnType<typeof useDetailStack<AgendaFrame>>;
  editHref?: string;
  onEdit?: (id: string) => void;
}) {
  const frame = stack.current;
  const title =
    frame?.kind === "block"
      ? frame.block.name
      : frame?.kind === "team"
        ? frame.team.name
        : (frame?.item.title ?? "Detalle");
  return (
    <>
      {" "}
      {frame && (
        <DetailSheet
          title={title}
          frameKey={
            frame.kind === "block"
              ? `block:${frame.block.id}`
              : frame.kind === "team"
                ? `team:${frame.team.id}`
                : `item:${frame.item.id}`
          }
          side={side}
          onBack={stack.depth > 1 ? stack.back : undefined}
          onClose={() => stack.close()}
        >
          {frame.kind === "block" ? (
            <>
              <p className="muted">
                {frame.block.start} ·{" "}
                {minutesLabel(frame.block.durationSeconds)}
              </p>
              {!!frame.block.people.length && (
                <section>
                  <h3>Responsables</h3>
                  <ul className="detail-list">
                    {frame.block.people.map((p, i) => (
                      <li key={`${p.id}-${i}`}>
                        <strong>{p.name}</strong>
                        <small>{p.role}</small>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {!!frame.block.guests?.length && (
                <section>
                  <h3>Invitados</h3>
                  <ul className="detail-list">
                    {frame.block.guests.map((g, i) => (
                      <li key={`${g.name}-${i}`}>
                        <strong>{g.name}</strong>
                        <small>Invitado{g.role ? ` · ${g.role}` : ""}</small>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {!!frame.block.teams.length && (
                <section>
                  <h3>Equipo</h3>
                  {frame.block.teams.map((team) => (
                    <button
                      type="button"
                      className="detail-link"
                      key={team.id}
                      onClick={() => stack.push({ kind: "team", team })}
                    >
                      <span>
                        {team.name}
                        {team.people.length > 0 && (
                          <small>
                            {team.people.length}{" "}
                            {team.people.length === 1 ? "persona" : "personas"}
                          </small>
                        )}
                      </span>
                      <ChevronRight size={18} />
                    </button>
                  ))}
                </section>
              )}
              {frame.block.songsNote && (
                <section>
                  <h3>Canciones</h3>
                  <p className="muted">{frame.block.songsNote}</p>
                </section>
              )}
              {frame.block.sections.map((s) => (
                <section key={s.title}>
                  <h3>{s.title}</h3>
                  {s.items.map((item) =>
                    // Only a title: nothing to open.
                    item.text || item.href || item.links?.length ? (
                      <button
                        type="button"
                        className="detail-link"
                        key={item.id}
                        onClick={() => stack.push({ kind: "item", item })}
                      >
                        {item.title}
                        <ChevronRight size={18} />
                      </button>
                    ) : (
                      <p className="detail-link" key={item.id}>
                        {item.title}
                      </p>
                    ),
                  )}
                </section>
              ))}
              {editHref && (
                <Link
                  className="button button-primary"
                  href={blockEditHref(editHref, frame.block.id)}
                >
                  Editar actividad
                </Link>
              )}
              {onEdit && (
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => {
                    stack.close(() => onEdit(frame.block.id));
                  }}
                >
                  Editar actividad
                </button>
              )}
            </>
          ) : frame.kind === "team" ? (
            <>
              <p className="muted">
                Solo las personas que tu cuenta puede ver.
              </p>
              <ul className="detail-list">
                {frame.team.people.map((p, i) => (
                  <li key={`${p.id}-${i}`}>
                    <strong>{p.name}</strong>
                    <small>{p.role}</small>
                  </li>
                ))}
              </ul>
              {!frame.team.people.length && (
                <p className="muted">Sin asignaciones visibles.</p>
              )}
            </>
          ) : (
            <>
              {frame.item.text && (
                <p className="detail-text">{frame.item.text}</p>
              )}
              {!!frame.item.links?.length && (
                <div className="editor-toolbar">
                  {frame.item.links.map((link) => (
                    <a
                      key={link.label}
                      className="button button-outline"
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Abrir en {link.label} ↗
                    </a>
                  ))}
                </div>
              )}
              {frame.item.href && (
                <a
                  className="button button-outline"
                  href={frame.item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Abrir recurso original ↗
                </a>
              )}
            </>
          )}
        </DetailSheet>
      )}
    </>
  );
}
