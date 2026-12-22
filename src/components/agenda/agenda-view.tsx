"use client";
import { minutesLabel } from "@/lib/live/model";
import { countLabel } from "@/lib/editor/presentation";
import { missingResponsiblesLabel } from "@/lib/editor/completion";
import Link from "next/link";
import {
  BookOpen,
  ChevronRight,
  Circle,
  Coffee,
  Mic,
  Music,
  Users,
} from "lucide-react";
import { DetailSheet, useDetailStack } from "@/components/ui/detail-sheet";
import { useMobileLayout } from "@/components/use-mobile-layout";
import {
  freeTimeLabel,
  agendaTone,
  agendaReadiness,
  blockEditHref,
  peopleLabel,
  sectionCount,
  sectionRange,
  type AgendaBlock,
  type AgendaSection,
} from "@/lib/agenda/model";
const NODE_ICONS = {
  music: Music,
  speaker: Mic,
  forum: Users,
  rest: Coffee,
} as const;
/** Nodo de la línea de tiempo: ícono por tipo de bloque (lámina V2). */
function Node({ block }: { block: AgendaBlock }) {
  const tone = agendaTone(block);
  const Icon = tone
    ? NODE_ICONS[tone]
    : block.sections?.length
      ? BookOpen
      : Circle;
  return (
    <span className="agenda-node" data-tone={tone} aria-hidden="true">
      <Icon
        size={Icon === Circle ? 6 : 14}
        strokeWidth={2}
        fill={Icon === Circle ? "currentColor" : "none"}
      />
    </span>
  );
}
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
  folded,
}: {
  blocks: AgendaBlock[];
  editHref?: string;
  onEdit?: (id: string) => void;
  onOpen?: (id: string) => void;
  /** A caller that already explains why the list is empty (a filter). */
  hideEmpty?: boolean;
  /** V2 · etapa 6: actividades ajenas a la vista, en una línea sin acciones. */
  folded?: { ids: ReadonlySet<string>; note: string };
}) {
  const stack = useDetailStack<AgendaFrame>();
  const mobile = useMobileLayout();
  const side = !mobile;
  // «Armado» is for whoever plans: the database hides other people's
  // responsibles from members, so their count would read as empty.
  const ready = agendaReadiness(blocks);
  const showReady = !!(editHref || onEdit) && ready.total > 0;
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
                style={
                  {
                    "--block-minutes": Math.round(b.durationSeconds / 60),
                  } as React.CSSProperties
                }
                data-in-section={
                  blocks.slice(0, i).some((x) => x.header) || undefined
                }
              >
                <Node block={b} />
                <button
                  type="button"
                  className={`agenda-row${b.free ? " is-free" : ""}`}
                  data-tone={agendaTone(b)}
                  aria-expanded={
                    stack.root?.kind === "block" && stack.root.block.id === b.id
                  }
                  onClick={() => {
                    onOpen?.(b.id);
                    stack.openRoot({ kind: "block", block: b });
                  }}
                >
                  <time>{b.start}</time>
                  <span>
                    <strong>{b.free ? freeTimeLabel(b.name) : b.name}</strong>
                    {b.relevance && (
                      <span className="pill agenda-tag">
                        {b.relevance === "mine" ? "Participás" : "Mi equipo"}
                      </span>
                    )}
                    <small>
                      {b.free && b.end ? `${b.start}–${b.end} · ` : ""}
                      {minutesLabel(b.durationSeconds)}
                      {b.people.length ? ` · ${peopleLabel(b.people)}` : ""}
                      {b.guests?.length
                        ? ` · Invitado: ${
                            b.guests.length > 2
                              ? `${b.guests
                                  .slice(0, 2)
                                  .map((g) => g.name)
                                  .join(", ")} y ${b.guests.length - 2} más`
                              : b.guests.map((g) => g.name).join(", ")
                          }`
                        : ""}
                      {b.teams.length
                        ? ` · ${b.teams.map((t) => t.name).join(", ")}`
                        : ""}
                      {sectionCount(b, "Actividades paralelas")
                        ? ` · ${countLabel(sectionCount(b, "Actividades paralelas"), "paralela", "paralelas")}`
                        : ""}
                    </small>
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
                            {team.people.length === 1
                              ? "asignado visible"
                              : "asignados visibles"}{" "}
                            a esta actividad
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
