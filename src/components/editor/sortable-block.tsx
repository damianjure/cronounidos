"use client";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useEffect, useRef, useState } from "react";
import { createPanelEntry } from "@/components/ui/use-back-dismiss";
import { ActivityCapsule } from "@/components/activity-capsule";
import { SongProviderIcon } from "@/components/song-provider-icon";
import { BlockMoveMenu } from "./block-move-menu";
import {
  isFreeBlock,
  isHeaderBlock,
  offerable,
  type EditorBlock,
} from "@/lib/editor/model";
import { swipeReveal } from "@/lib/editor/swipe";
import {
  countLabel,
  partStartLabels,
  rowPeople,
  shortName,
  songLeadRows,
  songNamesOfPart,
  durationText,
} from "@/lib/editor/presentation";
import { useWorshipView } from "@/lib/worship/context";
import {
  missingVoiceCount,
  voiceLabel,
  worshipForBlock,
} from "@/lib/worship/view";
import { MoveIcon } from "@/components/ui-icons";
import { ChevronRight } from "lucide-react";
/** True when the focused element has the on-screen keyboard open. */
// Solo se enlaza lo que es https: el dato viene de la base y no se confía en el esquema.
const httpsOnly = (url: string | undefined) =>
  url?.startsWith("https://") ? url : undefined;

export function shouldBlurBeforeDrag(active: Element | null): boolean {
  if (!active) return false;
  const tag = active.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    (active as HTMLElement).isContentEditable === true
  );
}

type DragHandler = (event: unknown) => void;
// dnd-kit's MouseSensor / TouchSensor (and PointerSensor) press handlers.
const PRESS_HANDLERS = ["onPointerDown", "onMouseDown", "onTouchStart"];

/**
 * Wraps dnd-kit's press handlers so `beforeDrag` runs first and the original
 * handler still runs in the same gesture: the drag starts as the keyboard
 * closes. Anything else (keyboard handlers) passes through untouched.
 */
export function composeDragListeners<
  L extends Record<string, DragHandler | undefined>,
>(listeners: L | undefined, beforeDrag: (event: unknown) => void): L {
  const composed: Record<string, DragHandler | undefined> = {};
  for (const [key, handler] of Object.entries(listeners ?? {})) {
    composed[key] =
      handler && PRESS_HANDLERS.includes(key)
        ? (event) => {
            beforeDrag(event);
            handler(event);
          }
        : handler;
  }
  return composed as L;
}

// One history entry for the duration buttons of every row: Back closes them.
let durationEntry: ReturnType<typeof createPanelEntry> | undefined;
function durationPanels() {
  if (!durationEntry) {
    durationEntry = createPanelEntry(window, "editor-duration");
    window.addEventListener("popstate", durationEntry.popped);
  }
  return durationEntry;
}

/** Names of the teams of a block: its own first, then its people's. */
function activityTeams(
  block: EditorBlock,
  teams: { id: string; name: string }[],
) {
  return [block.teamId, ...block.responsibles.map((r) => r.teamId)].map(
    (id) => teams.find((team) => team.id === id)?.name,
  );
}

/** Durations offered under the time of a row, in minutes. */
const DURATION_CHIPS = [5, 10, 15, 25, 30];

export function SortableBlock({
  block,
  typeName,
  people,
  teams = [],
  songs = [],
  onSongLead,
  onAddPart,
  partsOpenToken = 0,
  onDuration,
  sectionTotal,
  time,
  index,
  count,
  selected,
  busy,
  keyboardActive,
  keyboardTarget,
  onKeyboardToggle,
  onKeyboardMove,
  onKeyboardCancel,
  onSelect,
  onPickPeople,
  onDelete,
  onMove,
}: {
  block: EditorBlock;
  typeName?: string;
  people: { id: string; name: string; blocked?: boolean }[];
  /** Team catalog: with it, the capsule takes the color of its team. */
  teams?: { id: string; name: string }[];
  /** Song catalog: with it, a block that has songs shows the lead-voice list. */
  songs?: { id: string; name: string }[];
  onSongLead?: (songId: string, personId: string | null) => void;
  /** Appends a part to the block; the block duration follows the sum. */
  onAddPart?: () => void;
  /** Changes each time a part is added from outside: the parts open. */
  partsOpenToken?: number;
  /** Sets the duration from the row (the chips under the time). */
  onDuration?: (seconds: number) => void;
  /** On a header: the time and activities of its section. */
  sectionTotal?: { seconds: number; count: number };
  time: { label: string; dayOffset: number };
  index: number;
  count: number;
  selected: boolean;
  busy: boolean;
  keyboardActive: boolean;
  keyboardTarget: boolean;
  onKeyboardToggle: () => void;
  onKeyboardMove: (offset: number) => void;
  onKeyboardCancel: () => void;
  onSelect: () => void;
  /** «Sin responsable · Elegir ›»: opens the activity straight on «Personas». */
  onPickPeople?: () => void;
  /** Asks to delete; the editor decides whether to confirm first. */
  onDelete?: () => void;
  onMove: (offset: number) => void;
}) {
  const {
    setNodeRef,
    setActivatorNodeRef,
    attributes,
    listeners,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: block.clientKey });
  // Pressing the handle with a field focused closes the keyboard first, then
  // the original dnd-kit handler starts the drag (F3-20).
  const dragListeners = composeDragListeners(
    listeners as Record<string, DragHandler> | undefined,
    () => {
      const focused = document.activeElement;
      if (shouldBlurBeforeDrag(focused)) (focused as HTMLElement).blur();
    },
  );
  // Horizontal swipe to the left reveals «Eliminar»; the gesture alone never
  // deletes. Vertical movement is left to the page scroll.
  const [revealed, setRevealed] = useState(false);
  const [partsOpen, setPartsOpen] = useState(false);
  const [durationOpen, setDurationOpen] = useState(false);
  const [customMinutes, setCustomMinutes] = useState<string | null>(null);
  const [hideDuration] = useState(() => () => {
    setDurationOpen(false);
    setCustomMinutes(null);
  });
  useEffect(() => () => durationEntry?.drop(hideDuration), [hideDuration]);
  // The history entry goes first, so a save never races the step back.
  const closeDuration = async (after?: () => void) => {
    await durationPanels().leave(hideDuration);
    hideDuration();
    after?.();
  };
  // A part added from the sheet opens the list (state adjusted while rendering,
  // not in an effect).
  const [seenPartsToken, setSeenPartsToken] = useState(partsOpenToken);
  if (partsOpenToken !== seenPartsToken) {
    setSeenPartsToken(partsOpenToken);
    if (partsOpenToken > 0) setPartsOpen(true);
  }
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const free = isFreeBlock(block);
  const header = isHeaderBlock(block);
  const who = rowPeople(block, people);
  const leads = songLeadRows(block, songs, people);
  // Alabanza (S9, S10): la lectura acotada del día, solo para la actividad del
  // tipo propio (S2). Nunca trae letra, artista ni acordes; las voces vienen
  // como ids y el nombre se resuelve con el catálogo que esta sesión ya puede
  // leer. Con `source: block_songs` son las reuniones ya armadas (S11) y la
  // tarjeta sigue siendo la de hoy, con la lista ahora siempre a la vista.
  const worship = worshipForBlock(useWorshipView(), block.blockTypeId);
  const worshipShared = worship !== null && worship.source === "shared";
  const worshipSongs = worship?.songs ?? [];
  const worshipMissingVoices = missingVoiceCount(worshipSongs);
  // The people of the block come first: the lead voice is usually one of them.
  const blockPeople = new Set(block.responsibles.map((r) => r.personId));
  const inBlock = people.filter((p) => blockPeople.has(p.id));
  const others = people.filter((p) => !blockPeople.has(p.id));
  return (
    <li
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition: transition,
      }}
      data-drag-key={block.clientKey}
      data-swiped={revealed || undefined}
      onPointerDown={(event) => {
        if (!onDelete) return;
        if (event.pointerType === "mouse") return;
        swipe.current = { x: event.clientX, y: event.clientY };
      }}
      onPointerUp={(event) => {
        const start = swipe.current;
        swipe.current = null;
        if (!start) return;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        const decision = swipeReveal(dx, dy);
        if (decision !== "none") setRevealed(decision === "reveal");
      }}
      onPointerCancel={() => {
        swipe.current = null;
      }}
      data-dragging={isDragging || undefined}
      className={`editor-block ${free ? "is-free" : ""} ${header ? "is-header" : ""} ${selected ? "selected" : ""} ${keyboardTarget ? "keyboard-target" : ""}`}
    >
      <button
        ref={setActivatorNodeRef}
        className="drag-handle icon-button"
        aria-label={`Arrastrar ${block.name}`}
        {...attributes}
        {...dragListeners}
        aria-pressed={keyboardActive}
        onKeyDown={(event) => {
          if (event.code === "Space" || event.code === "Enter") {
            event.preventDefault();
            onKeyboardToggle();
          } else if (
            keyboardActive &&
            (event.code === "ArrowDown" || event.code === "ArrowUp")
          ) {
            event.preventDefault();
            onKeyboardMove(event.code === "ArrowDown" ? 1 : -1);
          } else if (keyboardActive && event.code === "Escape") {
            event.preventDefault();
            onKeyboardCancel();
          }
        }}
      >
        <MoveIcon />
      </button>
      {!header && (
        <ActivityCapsule
          name={block.name}
          typeName={typeName}
          free={free}
          teams={activityTeams(block, teams)}
          seconds={block.durationSeconds}
          onClick={onSelect}
        />
      )}
      <span className="planned-time">
        {time.label}
        {time.dayOffset > 0 && (
          <small>
            +{time.dayOffset} día{time.dayOffset > 1 ? "s" : ""}
          </small>
        )}
      </span>
      <button
        type="button"
        className="block-select"
        aria-pressed={selected}
        aria-describedby={`${block.clientKey}-meta`}
        title={block.name}
        onClick={onSelect}
      >
        {header ? (
          <span className="block-name-line">
            <strong>
              <span className="visually-hidden">Sección: </span>
              {block.name}
            </strong>
          </span>
        ) : free ? (
          <span className="block-name-line">
            <strong>
              <span className="visually-hidden">Libre: </span>
              {block.name}
            </strong>
          </span>
        ) : (
          <span className="block-name-line">
            <strong>{block.name}</strong>
          </span>
        )}
      </button>
      {/* Second line: secondary facts; pointer-only shortcut to the select
          button, which already describes itself with this text. */}
      <span
        id={`${block.clientKey}-meta`}
        className="block-meta"
        onClick={onSelect}
      >
        <small className="block-meta-line">
          {header ? (
            sectionTotal && sectionTotal.count > 0 ? (
              `${durationText(sectionTotal.seconds)} · ${countLabel(sectionTotal.count, "actividad", "actividades")}`
            ) : (
              "Sin tiempo"
            )
          ) : free ? (
            "Sin actividad"
          ) : (
            <>
              {block.subactivities.length > 0 && (
                <>
                  {countLabel(
                    block.subactivities.length,
                    "en simultáneo",
                    "en simultáneo",
                  )}
                  {" · "}
                </>
              )}
              {worshipShared && worship?.leaderName ? (
                // La tarjeta nueva dice a quién marcó Música para el día; la
                // línea de personas de hoy pasa al detalle (S10).
                <span className="block-people">
                  Responsable: {worship.leaderName}
                </span>
              ) : (
                <>
                  {who.empty && onPickPeople ? (
                    <button
                      type="button"
                      className="block-people block-people-empty block-people-pick"
                      onClick={(event) => {
                        // The meta line is a pointer shortcut to «Datos».
                        event.stopPropagation();
                        onPickPeople();
                      }}
                    >
                      {who.visible} · Elegir{" "}
                      <ChevronRight size={14} aria-hidden="true" />
                    </button>
                  ) : (
                    <span
                      className={`block-people${who.empty ? " block-people-empty" : ""}`}
                      title={who.empty ? undefined : who.full}
                      aria-hidden={who.empty ? undefined : "true"}
                    >
                      {who.visible}
                    </span>
                  )}
                  {!who.empty && (
                    <span className="visually-hidden">
                      Responsables: {who.full}
                    </span>
                  )}
                </>
              )}
            </>
          )}
          {block.visibility === "internal" ? " · Interna" : ""}
        </small>
        {block.resourceIds.length > 0 && (
          <small>
            {countLabel(block.resourceIds.length, "recurso", "recursos")}
          </small>
        )}
      </span>
      {/* The time opens a row of common durations (5·10·15·25·30); «Otro…» goes
          to the detail. With parts the time is their sum, so it stays text. */}
      {header || block.parts.length > 0 || !onDuration ? (
        <span className="duration-field" aria-hidden={header || undefined}>
          {!header && durationText(block.durationSeconds)}
        </span>
      ) : (
        <button
          type="button"
          className="duration-field duration-trigger"
          aria-expanded={durationOpen}
          aria-label={`Duración de ${block.name}: ${durationText(block.durationSeconds)}. Cambiar`}
          onClick={() => {
            if (durationOpen) return void closeDuration();
            durationPanels().open(hideDuration);
            setDurationOpen(true);
          }}
        >
          {durationText(block.durationSeconds)}
        </button>
      )}
      <BlockMoveMenu
        name={block.name}
        index={index}
        count={count}
        onMove={onMove}
      />
      {durationOpen && onDuration && (
        <div
          className="duration-chips"
          role="group"
          aria-label={`Duración de ${block.name}`}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.stopPropagation();
              void closeDuration();
            }
          }}
        >
          {customMinutes !== null ? (
            <form
              className="duration-custom"
              onSubmit={(event) => {
                event.preventDefault();
                const minutes = Number(customMinutes.replace(",", "."));
                if (!Number.isFinite(minutes) || minutes < 0 || minutes > 1440)
                  return;
                void closeDuration(() => onDuration(Math.round(minutes * 60)));
              }}
            >
              <input
                type="number"
                inputMode="decimal"
                min={0}
                max={1440}
                step={0.5}
                autoFocus
                aria-label={`Minutos de ${block.name}`}
                value={customMinutes}
                onChange={(event) => setCustomMinutes(event.target.value)}
              />
              <button type="submit" className="quick-chip">
                Listo
              </button>
            </form>
          ) : (
            <>
              {DURATION_CHIPS.map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  className="quick-chip"
                  aria-pressed={block.durationSeconds === minutes * 60}
                  onClick={() =>
                    void closeDuration(() => onDuration(minutes * 60))
                  }
                >
                  {minutes} min
                </button>
              ))}
              <button
                type="button"
                className="quick-chip quick-chip-more"
                onClick={() =>
                  setCustomMinutes(String(block.durationSeconds / 60))
                }
              >
                Otro…
              </button>
            </>
          )}
        </div>
      )}
      {/* Alabanza (S10, variante A): el listado siempre visible, con una marca
          solo cuando falta algo —chip «Sin letra» y «sin voz» suave—. Reusa la
          lista de canciones que ya existe en el vivo; no pide CSS nuevo. */}
      {!header && !free && worshipSongs.length > 0 && (
        <div className="block-songs" data-worship-list="true">
          <ol className="live-songs" aria-label={`Canciones de ${block.name}`}>
            {worshipSongs.map((song) => (
              <li key={song.position}>
                <span className="live-song-title">{song.title}</span>
                {!song.hasLyrics && (
                  <span className="st" data-tone="warn">
                    Sin letra
                  </span>
                )}
                {song.leadIds.length === 0 && (
                  <small className="muted">sin voz</small>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
      {/* El pie es el de hoy y abre el detalle: responsable del día, equipo y
          canciones con sus voces. Las voces se leen del repertorio de Música,
          así que acá no se editan; sin permiso para ver a la persona queda
          «Voz asignada» y sin error (S3). */}
      {!header && !free && worshipShared && worship && (
        <details className="block-songs" data-worship-detail="true">
          <summary>
            {countLabel(worshipSongs.length, "canción", "canciones")}
            {worshipMissingVoices > 0 && (
              <span className="block-songs-missing">
                {` · ${worshipMissingVoices} sin voz principal`}
              </span>
            )}
          </summary>
          <div>
            {worship.leaderName && (
              <p>
                <small className="muted">Responsable del día</small>
                <br />
                <strong>{worship.leaderName}</strong>
              </p>
            )}
            <p>
              <small className="muted">Equipo</small>
              <br />
              <span className="block-people">
                {who.empty ? "Sin responsables" : who.full}
              </span>
            </p>
            <ol aria-label="Canciones y voz principal">
              {worshipSongs.map((song) => (
                <li key={song.position}>
                  <span className="block-song-n">{song.position + 1}</span>
                  <span>
                    <strong>{song.title}</strong>
                    <br />
                    <small className="muted">
                      {voiceLabel(song.leadIds, people)}
                    </small>
                    {(httpsOnly(song.youtubeUrl) ||
                      httpsOnly(song.spotifyUrl)) && (
                      <>
                        <br />
                        {(["YouTube", "Spotify"] as const).map((provider) => {
                          const href = httpsOnly(
                            provider === "YouTube"
                              ? song.youtubeUrl
                              : song.spotifyUrl,
                          );
                          return href ? (
                            // Solo el ícono: en esta lista densa se toca y se va.
                            // El nombre accesible lo da el aria-label.
                            <a
                              key={provider}
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Abrir ${song.title} en ${provider}`}
                              title={provider}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                minWidth: 44,
                                minHeight: 44,
                              }}
                            >
                              <SongProviderIcon provider={provider} size={20} />
                            </a>
                          ) : null;
                        })}
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </details>
      )}
      {/* Sequential parts of the block (the duration of the block is their
          sum): listed under the row like the songs; a tap opens the detail. */}
      {!header && !free && block.parts.length > 0 && (
        <details
          className="block-parts"
          open={partsOpen}
          onToggle={(event) => setPartsOpen(event.currentTarget.open)}
        >
          <summary>{countLabel(block.parts.length, "parte", "partes")}</summary>
          <ol aria-label={`Partes de ${block.name}`}>
            {(() => {
              const starts = partStartLabels(time.label, block.parts);
              return block.parts.map((part, n) => {
                const person = part.personId
                  ? people.find((p) => p.id === part.personId)
                  : undefined;
                return (
                  <li key={part.clientKey}>
                    <button type="button" onClick={onSelect}>
                      <span className="block-part-time">{starts[n]}</span>
                      <span className="block-part-text">
                        <strong>{part.title}</strong>
                        {person && (
                          <small className="muted">
                            {shortName(person.name)}
                          </small>
                        )}
                        {songNamesOfPart(block, songs, part.clientKey).map(
                          (name, i) => (
                            <small className="muted block-part-song" key={i}>
                              ♪ {name}
                            </small>
                          ),
                        )}
                      </span>
                      <span className="block-part-duration">
                        {durationText(part.durationSeconds)}
                      </span>
                    </button>
                  </li>
                );
              });
            })()}
          </ol>
          {onAddPart && (
            <button
              type="button"
              className="block-part-add"
              disabled={busy || block.parts.length >= 30}
              onClick={onAddPart}
            >
              + Agregar parte
            </button>
          )}
        </details>
      )}
      {leads.rows.length > 0 && !header && !free && !worshipShared && (
        <details className="block-songs">
          <summary>
            {countLabel(leads.rows.length, "canción", "canciones")}
            {leads.missing > 0 && (
              <span className="block-songs-missing">
                {` · ${leads.missing} sin voz principal`}
              </span>
            )}
          </summary>
          <ol>
            {leads.rows.map((song, n) => {
              const offered = (list: typeof people) =>
                offerable(list, [song.leadId]);
              const here = offered(inBlock);
              const rest = offered(others);
              return (
                <li key={song.id}>
                  <span className="block-song-n">{n + 1}</span>
                  <label>
                    <strong>{song.title}</strong>
                    <select
                      aria-label={`Voz principal de ${song.title}`}
                      value={song.leadId ?? ""}
                      disabled={busy || !onSongLead}
                      onChange={(e) =>
                        onSongLead?.(song.id, e.target.value || null)
                      }
                    >
                      <option value="">Sin voz principal</option>
                      {here.length > 0 && (
                        <optgroup label="En esta actividad">
                          {here.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {rest.length > 0 && (
                        <optgroup label="Otras personas">
                          {rest.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  </label>
                </li>
              );
            })}
          </ol>
        </details>
      )}
      {revealed && (
        <div className="swipe-actions">
          <button
            type="button"
            className="swipe-delete"
            disabled={busy}
            aria-label={`Eliminar ${block.name}`}
            onClick={() => {
              setRevealed(false);
              onDelete?.();
            }}
          >
            Eliminar
          </button>
          <button
            type="button"
            className="swipe-cancel"
            onClick={() => setRevealed(false)}
          >
            Cancelar
          </button>
        </div>
      )}
    </li>
  );
}
