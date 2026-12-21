"use client";
import { appPath } from "@/lib/app-path";
import {
  type Dispatch,
  type SetStateAction,
  useId,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Trash2, Copy, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useReasonPrompt } from "@/components/ui/reason-dialog";
import { unavailableOn } from "@/lib/availability/model";
import { justifyUnavailable } from "@/app/(interno)/disponibilidad/actions";
import { saveBlockTemplate } from "@/app/(interno)/cronograma/catalogos/actions";
import { setMessageSlidesShared } from "@/app/(interno)/cronograma/actions";
import { ShareSlides, changeSlidesShare } from "./share-slides";
import {
  addGuest,
  safeUrl,
  HEADER_NAME,
  FREE_TIME_NAME,
  splitFullName,
  copyForPreview,
  validateFields,
  type Catalog,
  type EditorSnapshot,
  type EditorBlock,
  defaultCopyOptions,
} from "@/lib/editor/model";
import { QuickPersonForm, ResponsiblePicker } from "./responsible-picker";
import { CustomFields } from "./custom-fields";
import { PartsEditor } from "./parts-editor";
import { CatalogChoices as Choices } from "./catalog-choices";
import {
  toggleResponsible,
  type PickerData,
} from "@/lib/staffing/responsible-list";
import Link from "next/link";
import { postsLinkLabel, type TeamPosts } from "@/lib/editor/team-posts";
import { PasteLink, type NewLink } from "./paste-link";
import {
  NewMessage,
  type MessageInput,
  type NewMessageResult,
  type Preacher,
} from "./new-message";
import { blockPresentation } from "@/lib/editor/presentation";
import {
  templateSaveState,
  type TemplateSaveState,
} from "@/lib/editor/template-save";
import { MenuIcon } from "@/components/ui-icons";
import { SongKeySelect } from "@/components/music/song-key-select";
import {
  MAX_MINUTES,
  MINUTE_STEP,
  stepMinutes,
} from "@/lib/editor/duration-step";
// Presentation only: every section stays mounted, the tab just hides the rest.
const DETAIL_TABS = [
  ["datos", "Datos"],
  ["personas", "Personas"],
  ["canciones", "Canciones"],
  ["mas", "Más"],
] as const;
export type DetailTab = (typeof DETAIL_TABS)[number][0];

type CreatePerson = (
  firstName: string,
  lastName: string,
  teamId: string | null,
) => Promise<{ personId: string; name: string } | null>;

export function DetailPanel({
  active,
  activeFree,
  activeHeader,
  activeLean,
  askReason,
  busy,
  canCreatePerson,
  catalog,
  confirm,
  converting,
  createLink,
  createMessage,
  createPerson,
  currentType,
  demo,
  detailTab,
  edit,
  editSub,
  onMove,
  pickerData,
  preacher = { canSee: false, canHide: false },
  teamPosts = {},
  slides = null,
  requestDelete,
  selectBlock,
  setConverting,
  setDetailTab,
  setError,
  setSnapshot,
  snapshot,
  unavailable,
}: {
  active: EditorBlock | undefined;
  activeFree: boolean;
  activeHeader: boolean;
  activeLean: boolean;
  askReason: ReturnType<typeof useReasonPrompt>[1];
  busy: boolean;
  canCreatePerson: boolean;
  catalog: Catalog;
  confirm: ReturnType<typeof useConfirm>[1];
  converting: number | null;
  createPerson: CreatePerson;
  createLink: (input: {
    url: string;
    title: string;
    note: string;
  }) => Promise<NewLink | { message: string }>;
  createMessage: (
    input: MessageInput,
    savedId: string | undefined,
  ) => Promise<NewMessageResult>;
  currentType: Catalog["blockTypes"][number] | undefined;
  demo: boolean;
  detailTab: DetailTab;
  edit: (patch: Partial<EditorBlock>) => void;
  editSub: (
    index: number,
    patch: Partial<EditorBlock["subactivities"][number]>,
  ) => void;
  onMove: (key: string, offset: number) => void;
  pickerData: PickerData | null;
  /** What the person may do with the preacher (preacher_controls). */
  preacher?: Preacher;
  /** The team's posts of the meeting, by team: read only, from Personas. */
  teamPosts?: Record<string, TeamPosts>;
  /** Who may pass message slides to Multimedia: marked keys, saved keys. */
  slides?: { meetingId: string; marked: string[]; savedKeys: string[] } | null;
  requestDelete: (key: string) => void;
  selectBlock: (key: string) => void;
  setConverting: (index: number | null) => void;
  setDetailTab: (tab: DetailTab) => void;
  setError: (message: string) => void;
  setSnapshot: Dispatch<SetStateAction<EditorSnapshot>>;
  snapshot: EditorSnapshot;
  unavailable: ReturnType<typeof unavailableOn>;
}) {
  const [templateState, setTemplateState] = useState<TemplateSaveState>({
    status: "idle",
  });
  const [sharedSlides, setSharedSlides] = useState(
    () => new Set(slides?.marked ?? []),
  );
  // The notice belongs to the block it was saved from: reset when it changes.
  const [noticeKey, setNoticeKey] = useState(active?.clientKey);
  // A toast lives under any modal <dialog> (top layer), so inside the mobile
  // sheet the message is written in the panel instead.
  const [flash, setFlash] = useState<string | null>(null);
  const announce = (message: string) => {
    if (document.querySelector("dialog[open]")) setFlash(message);
    else toast(message);
  };
  if (noticeKey !== active?.clientKey) {
    setNoticeKey(active?.clientKey);
    setTemplateState({ status: "idle" });
    setFlash(null);
  }
  // The list starts on the activity's main team until another one is chosen.
  const [chosenTeam, setChosenTeam] = useState<{
    key: string;
    id: string;
  } | null>(null);
  const listKey = `${active?.clientKey}:${active?.teamId ?? ""}`;
  const team =
    chosenTeam?.key === listKey ? chosenTeam.id : (active?.teamId ?? "");
  // Rows taken out with a tap, to give them back as they were.
  const removed = useRef(new Map<string, EditorBlock["responsibles"]>());
  async function toggle(personId: string) {
    if (!active) return;
    const key = `${active.clientKey}:${personId}`;
    const before = removed.current.get(key);
    const next = toggleResponsible(active.responsibles, personId, team, before);
    if (next.removed) removed.current.set(key, next.removed);
    else if (!before && unavailable.has(personId)) {
      const name =
        catalog.people.find((p) => p.id === personId)?.name ?? "Esta persona";
      const reason = await askReason({
        title: `${name} marcó que no está disponible ese día`,
        description:
          "Podés agregarla igual: el motivo queda registrado para Coordinación.",
        confirmLabel: "Agregar con motivo",
        cancelLabel: "Elegir a otra persona",
      });
      if (!reason) return;
      const justified = await justifyUnavailable(
        snapshot.meetingId,
        personId,
        reason,
      );
      if (!justified.ok) {
        setError(justified.message);
        return;
      }
    }
    edit({ responsibles: next.responsibles });
  }
  const position = active
    ? snapshot.blocks.findIndex((b) => b.clientKey === active.clientKey)
    : -1;
  // «+ Nota privada» opens the field; it stays open once the person asked for
  // it, even if they empty it again. Reset by block, like the template notice.
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const minutesId = useId();
  const noteOpen = !!active && (!!active.notes || noteFor === active.clientKey);
  return (
    <section className="panel block-detail" data-active-tab={detailTab}>
      {active ? (
        <>
          <div className="section-title">
            <h2>Detalle de actividad</h2>
            <details className="block-menu" data-menu>
              <summary aria-label="Más acciones de actividad">
                <MenuIcon />
              </summary>
              <div className="block-menu-panel">
                {snapshot.blocks.length > 1 && position >= 0 && (
                  <>
                    <Button
                      variant="ghost"
                      disabled={busy || position === 0}
                      aria-label={`Mover ${active.name} arriba`}
                      onClick={(e) => {
                        e.currentTarget
                          .closest("details")
                          ?.removeAttribute("open");
                        onMove(active.clientKey, -1);
                      }}
                    >
                      <ArrowUp size={16} aria-hidden="true" />
                      Subir
                    </Button>
                    <Button
                      variant="ghost"
                      disabled={busy || position === snapshot.blocks.length - 1}
                      aria-label={`Mover ${active.name} abajo`}
                      onClick={(e) => {
                        e.currentTarget
                          .closest("details")
                          ?.removeAttribute("open");
                        onMove(active.clientKey, 1);
                      }}
                    >
                      <ArrowDown size={16} aria-hidden="true" />
                      Bajar
                    </Button>
                  </>
                )}
                <Button
                  disabled={busy}
                  variant="ghost"
                  onClick={() => {
                    const copied = copyForPreview(
                      { ...snapshot, blocks: [active] },
                      { ...defaultCopyOptions, notes: true },
                    ).blocks[0];
                    copied.name = `${active.name.slice(0, 192)} (copia)`;
                    const index = snapshot.blocks.findIndex(
                      (b) => b.clientKey === active.clientKey,
                    );
                    setSnapshot((s) => ({
                      ...s,
                      blocks: [
                        ...s.blocks.slice(0, index + 1),
                        copied,
                        ...s.blocks.slice(index + 1),
                      ],
                    }));
                    selectBlock(copied.clientKey);
                  }}
                >
                  <Copy size={16} />
                  Duplicar actividad
                </Button>
                {!demo && !activeHeader && !activeFree && (
                  <Button
                    disabled={busy || templateState.status === "saving"}
                    variant="ghost"
                    onClick={async () => {
                      const tap = templateSaveState(templateState, {
                        type: "tap",
                      });
                      setTemplateState(tap.state);
                      if (!tap.startCall) return;
                      const result = await saveBlockTemplate({
                        name: active.name,
                        block: active,
                      });
                      setTemplateState(
                        (prev) =>
                          templateSaveState(prev, {
                            type: "done",
                            ok: result.ok,
                            message: result.message,
                          }).state,
                      );
                      if (result.ok) toast.success(result.message);
                      else setError(result.message);
                    }}
                  >
                    Guardar como plantilla de bloque
                  </Button>
                )}
                <Button
                  variant="ghost"
                  aria-label={`Eliminar ${active.name}`}
                  disabled={busy}
                  onClick={() => requestDelete(active.clientKey)}
                >
                  <Trash2 size={16} />
                  Eliminar
                </Button>
              </div>
            </details>
          </div>
          {(templateState.status === "saved" ||
            templateState.status === "error") && (
            <p
              className={
                templateState.status === "error" ? "notice error" : "notice"
              }
              role="status"
            >
              {templateState.message}
            </p>
          )}
          {flash && (
            <p className="notice" role="status">
              {flash}
            </p>
          )}
          <p className="muted detail-context">
            {activeHeader
              ? "Título de sección: agrupa las filas que siguen y no suma tiempo."
              : activeFree
                ? "Tiempo sin actividad: suma su duración y corre los horarios siguientes."
                : blockPresentation(currentType?.name ?? active.name)
                    .description}
          </p>
          <nav
            hidden={activeLean}
            className="detail-section-nav"
            aria-label="Secciones de la actividad"
          >
            {DETAIL_TABS.map(([tab, label]) => (
              <button
                type="button"
                key={tab}
                aria-current={detailTab === tab ? "true" : undefined}
                onClick={() => setDetailTab(tab)}
              >
                {label}
              </button>
            ))}
          </nav>
          <div data-detail-tab="datos" hidden={detailTab !== "datos"}>
            <fieldset
              className="editor-fields"
              disabled={busy}
              data-detail-section="activity"
            >
              <div className="name-minutes">
                <label className="field">
                  Nombre
                  <input
                    aria-label={
                      activeHeader
                        ? "Nombre del encabezado"
                        : activeFree
                          ? "Nombre (opcional)"
                          : "Nombre de la actividad"
                    }
                    value={active.name}
                    maxLength={200}
                    placeholder={
                      activeHeader
                        ? HEADER_NAME
                        : activeFree
                          ? FREE_TIME_NAME
                          : undefined
                    }
                    onChange={(e) => edit({ name: e.target.value })}
                    onBlur={(e) => {
                      if (activeFree && !e.target.value.trim())
                        edit({ name: FREE_TIME_NAME });
                      if (activeHeader && !e.target.value.trim())
                        edit({ name: HEADER_NAME });
                    }}
                  />
                </label>
                {!activeHeader && (
                  <div className="field minutes-field">
                    <label htmlFor={minutesId}>Minutos</label>
                    <div className="minutes-stepper">
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={`Quitar ${MINUTE_STEP} minutos`}
                        disabled={active.durationSeconds <= 0}
                        onClick={() =>
                          edit({
                            durationSeconds: stepMinutes(
                              active.durationSeconds,
                              -1,
                            ),
                          })
                        }
                      >
                        <Minus size={18} aria-hidden="true" />
                      </button>
                      <input
                        id={minutesId}
                        aria-label="Duración (minutos)"
                        type="number"
                        inputMode="decimal"
                        min={0}
                        max={MAX_MINUTES}
                        step={0.5}
                        value={active.durationSeconds / 60}
                        onChange={(e) =>
                          edit({
                            durationSeconds: Math.round(
                              Number(e.target.value) * 60,
                            ),
                          })
                        }
                      />
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={`Sumar ${MINUTE_STEP} minutos`}
                        disabled={active.durationSeconds >= MAX_MINUTES * 60}
                        onClick={() =>
                          edit({
                            durationSeconds: stepMinutes(
                              active.durationSeconds,
                              1,
                            ),
                          })
                        }
                      >
                        <Plus size={18} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
              {activeFree && (
                <label>
                  <input
                    type="checkbox"
                    checked={active.visibility === "public"}
                    onChange={(e) =>
                      edit({
                        visibility: e.target.checked ? "public" : "internal",
                      })
                    }
                  />{" "}
                  Mostrar en la agenda pública como «Libre»
                </label>
              )}
              {!activeLean && (
                <>
                  <label className="field">
                    Equipo principal
                    <select
                      value={active.teamId ?? ""}
                      onChange={(e) => edit({ teamId: e.target.value || null })}
                    >
                      <option value="">Sin equipo</option>
                      {catalog.teams.map((t) => (
                        <option value={t.id} key={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    Visibilidad
                    <select
                      value={active.visibility}
                      onChange={(e) =>
                        edit({
                          visibility: e.target.value as "public" | "internal",
                        })
                      }
                    >
                      <option value="public">Agenda pública</option>
                      <option value="internal">Solo agenda interna</option>
                    </select>
                  </label>
                  {noteOpen ? (
                    <label className="field">
                      Nota privada
                      <textarea
                        rows={4}
                        aria-label="Nota privada"
                        maxLength={12000}
                        autoFocus={noteFor === active.clientKey}
                        value={active.notes}
                        onChange={(e) => edit({ notes: e.target.value })}
                      />
                    </label>
                  ) : (
                    <button
                      type="button"
                      className="button button-outline add-note"
                      onClick={() => setNoteFor(active.clientKey)}
                    >
                      + Nota privada
                    </button>
                  )}
                  <label className="field">
                    Indicación para en vivo
                    <input
                      maxLength={140}
                      aria-describedby="live-note-help"
                      placeholder="Ej.: entrar por el costado del escenario"
                      value={active.liveNote}
                      onChange={(e) => edit({ liveNote: e.target.value })}
                    />
                  </label>
                  <p id="live-note-help" className="muted">
                    La ven quien opera el vivo y todas las personas que sirven
                    en la reunión. Máximo 140 caracteres.
                  </p>
                </>
              )}
            </fieldset>
          </div>
          {!activeLean && (
            <>
              <div data-detail-tab="personas" hidden={detailTab !== "personas"}>
                {teamPosts[team] && (
                  <section
                    className="editor-team-posts"
                    aria-label={`${teamPosts[team].name} en esta reunión`}
                  >
                    <h4>{teamPosts[team].name} en esta reunión</h4>
                    {teamPosts[team].lines.length > 0 ? (
                      <ul className="member-list">
                        {teamPosts[team].lines.map((line) => (
                          <li key={line.id}>{line.text}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="muted">Todavía sin puestos.</p>
                    )}
                    {postsLinkLabel(teamPosts[team]) && (
                      <Link
                        className="title-action"
                        href={`/cronograma/${snapshot.meetingId}/personas#equipo-${team}`}
                      >
                        {postsLinkLabel(teamPosts[team])}
                      </Link>
                    )}
                  </section>
                )}
                <details
                  className="editor-choices"
                  data-detail-section="team"
                  open
                >
                  <summary>
                    {teamPosts[team] ? "Conduce" : "Responsables"} (
                    {active.responsibles.length + active.guests.length})
                  </summary>
                  {active.guests.map((g, index) =>
                    converting === index ? (
                      <QuickPersonForm
                        key={`guest-${index}-${g.name}`}
                        initial={splitFullName(g.name)}
                        disabled={busy}
                        submitLabel="Crear y reemplazar"
                        onCancel={() => setConverting(null)}
                        onSubmit={async (firstName, lastName) => {
                          const created = await createPerson(
                            firstName,
                            lastName,
                            team || null,
                          );
                          if (!created) return;
                          edit({
                            guests: active.guests.filter((_, i) => i !== index),
                            responsibles: [
                              ...active.responsibles,
                              {
                                assignmentId: null,
                                personId: created.personId,
                                teamId: team || null,
                                roleId:
                                  catalog.roles.find((r) => r.name === g.role)
                                    ?.id ?? null,
                              },
                            ],
                          });
                          setConverting(null);
                          announce(
                            `${created.name} pasó al directorio y quedó como responsable.`,
                          );
                        }}
                      />
                    ) : (
                      <div
                        className="selection-row"
                        key={`guest-${index}-${g.name}`}
                      >
                        <span>
                          {g.name}
                          <small>
                            <span className="guest-tag">Invitado</span> · Solo
                            esta actividad, sin confirmación
                          </small>
                          <input
                            className="guest-role"
                            aria-label={`Rol de ${g.name}`}
                            placeholder="Rol (ej.: Expositora)"
                            maxLength={80}
                            value={g.role}
                            disabled={busy}
                            onChange={(e) =>
                              edit({
                                guests: active.guests.map((guest, i) =>
                                  i === index
                                    ? { ...guest, role: e.target.value }
                                    : guest,
                                ),
                              })
                            }
                          />
                        </span>
                        <button
                          type="button"
                          className="icon-button"
                          disabled={busy}
                          aria-label={`Quitar invitado ${g.name}`}
                          onClick={() =>
                            edit({
                              guests: active.guests.filter(
                                (_, i) => i !== index,
                              ),
                            })
                          }
                        >
                          <Trash2 size={16} />
                        </button>
                        {canCreatePerson && (
                          <Button
                            type="button"
                            variant="outline"
                            disabled={busy}
                            aria-label={`Pasar ${g.name} a persona del directorio`}
                            onClick={() => setConverting(index)}
                          >
                            Pasar a persona
                          </Button>
                        )}
                      </div>
                    ),
                  )}
                  <ResponsiblePicker
                    key={listKey}
                    people={catalog.people}
                    data={pickerData}
                    teams={catalog.teams}
                    teamId={team}
                    onTeam={(id) => setChosenTeam({ key: listKey, id })}
                    day={snapshot.metadata.date}
                    unavailable={unavailable}
                    selected={
                      new Set(active.responsibles.map((r) => r.personId))
                    }
                    canCreatePerson={canCreatePerson}
                    disabled={busy}
                    onToggle={(id) => void toggle(id)}
                    onGuest={(name) => {
                      const added = addGuest(active.guests, name, "");
                      if (added.ok) edit({ guests: added.guests });
                      else
                        setError(
                          added.reason === "full"
                            ? "Una actividad admite hasta 20 invitados."
                            : "Ese invitado ya está en la actividad.",
                        );
                    }}
                    onCreatePerson={async (firstName, lastName) => {
                      const created = await createPerson(
                        firstName,
                        lastName,
                        team || null,
                      );
                      if (!created) return false;
                      edit({
                        responsibles: toggleResponsible(
                          active.responsibles,
                          created.personId,
                          team,
                        ).responsibles,
                      });
                      announce(
                        `${created.name} quedó en el directorio y como responsable.`,
                      );
                      return true;
                    }}
                  />
                  {active.responsibles.length > 0 && (
                    <p className="assign-group-title responsible-chosen">
                      Elegidas
                    </p>
                  )}
                  {active.responsibles.map((r, index) => {
                    const name =
                      catalog.people.find((p) => p.id === r.personId)?.name ||
                      "Persona no disponible";
                    const roles = catalog.roles.filter(
                      (role) => !role.teamId || role.teamId === r.teamId,
                    );
                    return (
                      <div
                        className="selection-row"
                        key={r.assignmentId || `${r.personId}-${index}`}
                      >
                        <span>
                          {name}
                          <small>
                            {r.assignmentId
                              ? `${
                                  catalog.roles.find(
                                    (role) => role.id === r.roleId,
                                  )?.name || "Responsable"
                                } · ${teamPosts[r.teamId ?? ""] ? "De antes" : "Asignación existente"}`
                              : "Confirmación pendiente al guardar"}
                          </small>
                          {/* A saved assignment keeps its role: changing it
                              would replace it and lose the confirmation. */}
                          {!r.assignmentId &&
                            roles.length > 0 &&
                            !teamPosts[r.teamId ?? ""] && (
                              <select
                                className="guest-role"
                                aria-label={`Rol de ${name}`}
                                value={r.roleId ?? ""}
                                disabled={busy}
                                onChange={(e) =>
                                  edit({
                                    responsibles: active.responsibles.map(
                                      (other, i) =>
                                        i === index
                                          ? {
                                              ...other,
                                              roleId: e.target.value || null,
                                            }
                                          : other,
                                    ),
                                  })
                                }
                              >
                                <option value="">Sin rol</option>
                                {roles.map((role) => (
                                  <option key={role.id} value={role.id}>
                                    {role.name}
                                  </option>
                                ))}
                              </select>
                            )}
                        </span>
                        <button
                          type="button"
                          className="icon-button"
                          disabled={busy}
                          aria-label={`Quitar responsable ${name}`}
                          onClick={() =>
                            edit({
                              responsibles: active.responsibles.filter(
                                (_, i) => i !== index,
                              ),
                            })
                          }
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    );
                  })}
                </details>
              </div>
              <div
                data-detail-tab="canciones"
                hidden={detailTab !== "canciones"}
              >
                <Choices
                  key={`${active.clientKey}-songs`}
                  label="Canciones en orden"
                  summary={`En orden · ${active.songIds.length}`}
                  section="songs"
                  suggested
                  items={catalog.songs}
                  value={active.songIds}
                  disabled={busy}
                  onChange={(songIds) => edit({ songIds })}
                  addLabel="+ Agregar canciones"
                  rowExtra={(songId) => (
                    <span className="song-key-quick">
                      <SongKeySelect
                        title={
                          catalog.songs.find((s) => s.id === songId)?.name ??
                          "la canción"
                        }
                        value={active.songKeys?.[songId] ?? ""}
                        disabled={busy}
                        onChange={(e) =>
                          edit({
                            songKeys: {
                              ...active.songKeys,
                              [songId]: e.target.value,
                            },
                          })
                        }
                      />
                    </span>
                  )}
                />
                {active.songIds.length > 0 && active.parts.length > 0 && (
                  <fieldset
                    className="editor-fields song-parts"
                    disabled={busy}
                  >
                    <legend>
                      ¿En qué parte se toca cada canción? (opcional)
                    </legend>
                    {active.songIds.map((songId) => {
                      const song = catalog.songs.find((s) => s.id === songId);
                      const assigned = active.songParts?.[songId];
                      const value = active.parts.some(
                        (p) => p.clientKey === assigned,
                      )
                        ? assigned
                        : "";
                      return (
                        <label className="field" key={songId}>
                          {`Parte de ${song?.name ?? "la canción"}`}
                          <select
                            value={value}
                            onChange={(e) => {
                              const next = { ...active.songParts };
                              if (e.target.value) next[songId] = e.target.value;
                              else delete next[songId];
                              edit({ songParts: next });
                            }}
                          >
                            <option value="">Toda la actividad</option>
                            {active.parts.map((part) => (
                              <option
                                key={part.clientKey}
                                value={part.clientKey}
                              >
                                {part.title}
                              </option>
                            ))}
                          </select>
                        </label>
                      );
                    })}
                  </fieldset>
                )}
              </div>
              <div data-detail-tab="mas" hidden={detailTab !== "mas"}>
                <Choices
                  key={`${active.clientKey}-announcements`}
                  label="Anuncios"
                  section="announcements"
                  suggested={
                    blockPresentation(currentType?.name ?? active.name).kind ===
                    "announcement"
                  }
                  items={catalog.announcements}
                  value={active.announcementIds}
                  disabled={busy}
                  onChange={(announcementIds) => edit({ announcementIds })}
                />
                <Choices
                  key={`${active.clientKey}-messages`}
                  label="Mensaje"
                  section="messages"
                  suggested={
                    blockPresentation(currentType?.name ?? active.name).kind ===
                    "message"
                  }
                  items={catalog.messages}
                  value={active.messageIds}
                  disabled={busy}
                  onChange={(messageIds) => edit({ messageIds })}
                  header={
                    <>
                      <NewMessage
                        disabled={busy}
                        people={catalog.people}
                        preacher={preacher}
                        onCreate={async (input, savedId) => {
                          const created = await createMessage(input, savedId);
                          if ("added" in created)
                            edit({
                              messageIds: [
                                ...active.messageIds,
                                created.added.id,
                              ],
                            });
                          return created;
                        }}
                      />
                      <p className="muted">Elegir uno ya cargado</p>
                    </>
                  }
                />
                {slides && active.messageIds.length > 0 && (
                  <ShareSlides
                    key={`${active.clientKey}-slides`}
                    checked={sharedSlides.has(active.clientKey)}
                    saved={slides.savedKeys.includes(active.clientKey)}
                    disabled={busy || demo}
                    onChange={(next) =>
                      changeSlidesShare(
                        next,
                        (shared) =>
                          setMessageSlidesShared({
                            meetingId: slides.meetingId,
                            blockKey: active.clientKey,
                            shared,
                          }),
                        (shared) =>
                          setSharedSlides((set) => {
                            const copy = new Set(set);
                            if (shared) copy.add(active.clientKey);
                            else copy.delete(active.clientKey);
                            return copy;
                          }),
                      )
                    }
                  />
                )}
                <Choices
                  key={`${active.clientKey}-resources`}
                  label="Recursos y enlaces"
                  section="resources"
                  items={catalog.resources}
                  value={active.resourceIds}
                  disabled={busy}
                  onChange={(resourceIds) => edit({ resourceIds })}
                  header={
                    <PasteLink
                      disabled={busy}
                      onCreate={async (input) => {
                        const created = await createLink(input);
                        if ("message" in created) return created;
                        edit({
                          resourceIds: [...active.resourceIds, created.id],
                        });
                        return created;
                      }}
                    />
                  }
                />
                {active.resourceIds.map((id) => {
                  const resource = catalog.resources.find((r) => r.id === id);
                  const href =
                    resource && resource.storagePath
                      ? appPath(`/recursos/${resource.id}`)
                      : resource?.url && safeUrl.safeParse(resource.url).success
                        ? resource.url
                        : null;
                  return href ? (
                    <a
                      className="button button-ghost resource-link"
                      key={id}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Abrir {resource?.name ?? "recurso"}
                    </a>
                  ) : null;
                })}
                <details
                  className="editor-choices"
                  key={active.clientKey}
                  open={active.subactivities.length > 0}
                >
                  <summary>
                    Actividades en simultáneo ({active.subactivities.length})
                  </summary>
                  {active.subactivities.map((s, i) => (
                    <fieldset
                      className="editor-fields parallel-activity"
                      disabled={busy}
                      key={s.clientKey}
                    >
                      <label className="field">
                        Nombre de la actividad en simultáneo
                        <input
                          value={s.title}
                          onChange={(e) =>
                            editSub(i, { title: e.target.value })
                          }
                        />
                      </label>
                      <div className="field-grid">
                        <label className="field">
                          Comienza (segundos desde el inicio del bloque)
                          <input
                            type="number"
                            min={0}
                            value={s.offsetSeconds}
                            onChange={(e) =>
                              editSub(i, {
                                offsetSeconds: Number(e.target.value),
                              })
                            }
                          />
                        </label>
                        <label className="field">
                          Duración (segundos)
                          <input
                            type="number"
                            min={0}
                            value={s.durationSeconds}
                            onChange={(e) =>
                              editSub(i, {
                                durationSeconds: Number(e.target.value),
                              })
                            }
                          />
                        </label>
                      </div>
                      <label className="field">
                        Equipo de la actividad en simultáneo
                        <select
                          value={s.teamId ?? ""}
                          onChange={(e) =>
                            editSub(i, { teamId: e.target.value || null })
                          }
                        >
                          <option value="">Heredar equipo principal</option>
                          {catalog.teams.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="field">
                        Responsable de la actividad en simultáneo
                        <select
                          value={s.personId ?? ""}
                          onChange={(event) =>
                            editSub(i, {
                              personId: event.target.value || null,
                            })
                          }
                        >
                          <option value="">Sin responsable</option>
                          {catalog.people.map((person) => (
                            <option key={person.id} value={person.id}>
                              {person.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="field">
                        Notas de la actividad en simultáneo
                        <textarea
                          value={s.notes}
                          rows={2}
                          onChange={(e) =>
                            editSub(i, { notes: e.target.value })
                          }
                        />
                      </label>
                      <CustomFields
                        schema={s.fieldSchema}
                        values={s.customFields}
                        disabled={busy}
                        onSchema={(fieldSchema) => editSub(i, { fieldSchema })}
                        onValues={(customFields) =>
                          editSub(i, { customFields })
                        }
                      />
                      <Button
                        variant="ghost"
                        onClick={() =>
                          edit({
                            subactivities: active.subactivities.filter(
                              (_, j) => i !== j,
                            ),
                          })
                        }
                      >
                        Quitar actividad en simultáneo
                      </Button>
                    </fieldset>
                  ))}
                  <Button
                    disabled={busy}
                    variant="outline"
                    onClick={() =>
                      edit({
                        subactivities: [
                          ...active.subactivities,
                          {
                            clientKey: crypto.randomUUID(),
                            title: "Nueva actividad en simultáneo",
                            teamId: null,
                            personId: null,
                            offsetSeconds: 0,
                            durationSeconds: Math.min(
                              60,
                              active.durationSeconds,
                            ),
                            notes: "",
                            fieldSchema: [],
                            customFields: {},
                          },
                        ],
                      })
                    }
                  >
                    Agregar actividad en simultáneo
                  </Button>
                  <p className="muted">
                    Las actividades en simultáneo no desplazan el cronograma
                    principal.
                  </p>
                </details>
                <PartsEditor
                  block={active}
                  teams={catalog.teams}
                  people={catalog.people}
                  busy={busy}
                  onChange={edit}
                />
                <details
                  className="editor-choices advanced-fields"
                  data-detail-section="advanced"
                >
                  <summary>Opciones avanzadas</summary>
                  <CustomFields
                    schema={active.fieldSchema}
                    values={active.customFields}
                    disabled={busy}
                    onSchema={(fieldSchema) => edit({ fieldSchema })}
                    onValues={(customFields) => edit({ customFields })}
                  />
                  {currentType &&
                    JSON.stringify(currentType.fieldSchema) !==
                      JSON.stringify(active.fieldSchema) && (
                      <div className="notice">
                        <p>
                          Hay una versión nueva de este tipo. Esta actividad
                          conserva su definición hasta que decidas actualizarla.
                        </p>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={busy}
                          onClick={async () => {
                            if (
                              !(await confirm({
                                title:
                                  "¿Aplicar la definición actual a esta actividad?",
                                description:
                                  "Los valores incompatibles se quitarán del borrador. La agenda publicada no cambia hasta publicar.",
                                confirmLabel: "Aplicar definición",
                                cancelLabel: "Mantener la actual",
                              }))
                            )
                              return;
                            const compatible = Object.fromEntries(
                              Object.entries(active.customFields).filter(
                                ([key, value]) => {
                                  const field = currentType.fieldSchema.find(
                                    (item) => item.key === key,
                                  );
                                  if (!field) return false;
                                  let invalid = false;
                                  validateFields(
                                    [field],
                                    { [key]: value },
                                    () => {
                                      invalid = true;
                                    },
                                  );
                                  return !invalid;
                                },
                              ),
                            );
                            edit({
                              fieldSchema: currentType.fieldSchema,
                              customFields: compatible,
                            });
                          }}
                        >
                          Aplicar definición a esta actividad
                        </Button>
                      </div>
                    )}
                </details>
              </div>
            </>
          )}
        </>
      ) : (
        <p className="empty muted">
          Seleccioná una actividad para editar sus detalles.
        </p>
      )}
    </section>
  );
}
