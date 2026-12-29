"use client";
import { type Dispatch, type SetStateAction, useId, useState } from "react";
import { toast } from "sonner";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useReasonPrompt } from "@/components/ui/reason-dialog";
import { unavailableOn } from "@/lib/availability/model";
import {
  type Catalog,
  type EditorSnapshot,
  type EditorBlock,
} from "@/lib/editor/model";
import type { PickerData } from "@/lib/staffing/responsible-list";
import type { TeamPosts } from "@/lib/editor/team-posts";
import type { NewLink } from "./paste-link";
import type { MessageInput, NewMessageResult, Preacher } from "./new-message";
import {
  blockPresentation,
  contentTabs,
  type ContentTab,
} from "@/lib/editor/presentation";
import type { TemplateSaveState } from "@/lib/editor/template-save";
import { DetailActivityTab } from "./detail-activity-tab";
import { DetailAnnouncementsTab } from "./detail-announcements-tab";
import { DetailMenu } from "./detail-menu";
import { DetailMessageTab, type SlidesShare } from "./detail-message-tab";
import { DetailMoreTab } from "./detail-more-tab";
import type { Conduct } from "./no-notice";
import { DetailPeopleTab, type CreatePerson } from "./detail-people-tab";
import { DetailSongsTab } from "./detail-songs-tab";
import { useDetailResponsibles } from "./use-detail-responsibles";
export type DetailTab = "datos" | "personas" | ContentTab | "mas";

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
  detailTab: askedTab,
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
  slides?: SlidesShare | null;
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
  const responsibles = useDetailResponsibles({
    active,
    askReason,
    catalog,
    edit,
    setError,
    snapshot,
    unavailable,
  });
  // Which content tabs there are depends on the activity. The one being looked
  // at stays while the person is on it, even if they empty it.
  const [kept, setKept] = useState("");
  const offered = active ? contentTabs(active, currentType?.name) : [];
  const here = `${active?.clientKey}:${askedTab}`;
  if (offered.some(([tab]) => tab === askedTab) && kept !== here) setKept(here);
  const contents =
    active && kept === here
      ? contentTabs(active, currentType?.name, askedTab)
      : offered;
  const tabs: [DetailTab, string][] = [
    ["datos", "Datos"],
    ["personas", "Personas"],
    ...contents,
    ["mas", "Más"],
  ];
  const detailTab = tabs.some(([tab]) => tab === askedTab) ? askedTab : "datos";
  const has = (tab: ContentTab) => contents.some(([other]) => other === tab);
  const conduct: Conduct = {
    chosen: new Set(active?.responsibles.map((r) => r.personId)),
    add: async (personId) => {
      const name = catalog.people.find((p) => p.id === personId)?.name;
      if (await responsibles.toggle(personId))
        announce(`${name} quedó entre quienes conducen.`);
    },
  };
  // «+ Nota para el equipo» opens the field; it stays open once the person asked for
  // it, even if they empty it again. Reset by block, like the template notice.
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const minutesId = useId();
  return (
    <section className="panel block-detail" data-active-tab={detailTab}>
      {active ? (
        <>
          <div className="section-title">
            <h2>Detalle de actividad</h2>
            <DetailMenu
              active={active}
              activeFree={activeFree}
              activeHeader={activeHeader}
              busy={busy}
              demo={demo}
              onMove={onMove}
              requestDelete={requestDelete}
              selectBlock={selectBlock}
              setError={setError}
              setSnapshot={setSnapshot}
              setTemplateState={setTemplateState}
              snapshot={snapshot}
              templateState={templateState}
            />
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
            className="section-tabs detail-section-nav"
            aria-label="Secciones de la actividad"
          >
            {tabs.map(([tab, label]) => (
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
          <DetailActivityTab
            active={active}
            activeFree={activeFree}
            activeHeader={activeHeader}
            activeLean={activeLean}
            busy={busy}
            catalog={catalog}
            edit={edit}
            hidden={detailTab !== "datos"}
            minutesId={minutesId}
            noteFor={noteFor}
            setNoteFor={setNoteFor}
          />
          {!activeLean && (
            <>
              <DetailPeopleTab
                {...responsibles}
                active={active}
                announce={announce}
                busy={busy}
                canCreatePerson={canCreatePerson}
                catalog={catalog}
                converting={converting}
                createPerson={createPerson}
                edit={edit}
                hidden={detailTab !== "personas"}
                pickerData={pickerData}
                setConverting={setConverting}
                setError={setError}
                snapshot={snapshot}
                teamPosts={teamPosts}
                unavailable={unavailable}
              />
              {has("canciones") && (
                <DetailSongsTab
                  active={active}
                  catalog={catalog}
                  hidden={detailTab !== "canciones"}
                />
              )}
              {has("mensaje") && (
                <DetailMessageTab
                  active={active}
                  busy={busy}
                  catalog={catalog}
                  conduct={conduct}
                  createMessage={createMessage}
                  demo={demo}
                  edit={edit}
                  hidden={detailTab !== "mensaje"}
                  preacher={preacher}
                  setSharedSlides={setSharedSlides}
                  sharedSlides={sharedSlides}
                  slides={slides}
                />
              )}
              {has("anuncios") && (
                <DetailAnnouncementsTab
                  active={active}
                  busy={busy}
                  catalog={catalog}
                  edit={edit}
                  hidden={detailTab !== "anuncios"}
                />
              )}
              <DetailMoreTab
                active={active}
                busy={busy}
                catalog={catalog}
                conduct={conduct}
                confirm={confirm}
                createLink={createLink}
                currentType={currentType}
                edit={edit}
                editSub={editSub}
                hidden={detailTab !== "mas"}
              />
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
