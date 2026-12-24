"use client";
import { diffBlocks } from "@/lib/editor/block-diff";
import { trackSaveOutcome } from "@/lib/editor/save-outcome";
import { saveWithRecovery } from "@/lib/editor/recovery";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import Link from "next/link";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import {
  DndContext,
  type Modifier,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  closestCenter,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { EmptyState } from "@/components/empty-state";
import { AddSheet } from "./add-sheet";
import { DuplicateSheet } from "./duplicate-sheet";
import { QuickAdd } from "./quick-add";
import {
  blocksToComplete,
  missingResponsiblesLabel,
  sectionTotals,
} from "@/lib/editor/completion";
import { useWorshipView } from "@/lib/worship/context";
import { worshipForBlock } from "@/lib/worship/view";
import type { TeamPosts } from "@/lib/editor/team-posts";
import { DetailPanel, type DetailTab } from "./detail-panel";
import { ChevronRight, Clock, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/submit-button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useReasonPrompt } from "@/components/ui/reason-dialog";
import type { PickerData } from "@/lib/staffing/responsible-list";
import { unavailableOn } from "@/lib/availability/model";
import {
  saveMeeting,
  readEditorSnapshot,
  loadPublishNotified,
  loadPublishPreview,
  loadPublishedBlocks,
  duplicateMeeting,
  quickCreatePerson,
  createBlockLink,
} from "@/app/(interno)/cronograma/actions";
import { saveTemplate } from "@/app/(interno)/cronograma/catalogos/actions";
import { saveCatalogItem } from "@/app/(interno)/cronograma/contenidos/actions";
import { submitMessage, type MessageInput, type Preacher } from "./new-message";
import {
  freeBlock,
  headerBlock,
  isFreeBlock,
  isHeaderBlock,
  reorder,
  insertBlockAt,
  removeBlock,
  describeBlockContent,
  plannedTimes,
  snapshotSchema,
  DEFAULT_TIMEZONE,
  copyForPreview,
  type Catalog,
  type CatalogItem,
  type EditorSnapshot,
  type EditorBlock,
  type CopyOptions,
  emptyBlock,
  VERSION_CONFLICT_MESSAGE,
} from "@/lib/editor/model";
import { optimisticSave } from "@/lib/editor/transaction";
import { SortableBlock } from "./sortable-block";
import {
  predefinedBlock,
  splitIntoParts,
  withPartsDuration,
} from "@/lib/program/parts";
import { blockFromTemplate } from "@/lib/editor/templates";
import { EditorDetail } from "./editor-detail";
import { BlockPicker } from "./block-picker";
import { AUTOSAVE_DELAY_MS, shouldAutosave } from "@/lib/editor/autosave";
import {
  comparisonRetry,
  describePublish,
  publishConfirmLabel,
  publishTitle,
  withoutResponsibleLine,
  type PublishNotified,
} from "@/lib/editor/publish-preview";
import { useUnsavedChanges } from "./use-unsaved-changes";
import { useEditorBackup } from "./use-editor-backup";
import { ReviewPanel } from "./review-panel";
import { PublishedNext } from "./published-next";
import { reviewAfterSave } from "@/lib/editor/review";
import type { MeetingReview } from "@/lib/editor/review";
import {
  editorDetailSubtitle,
  editorHeadingSummary,
  editorSaveState,
  publishAction,
  PUBLISH_BLOCKED_REASON,
} from "@/lib/editor/presentation";
import { useMobileLayout } from "@/components/use-mobile-layout";
import { useDetailStack } from "@/components/ui/detail-sheet";
import { SheetDialog } from "@/components/account-sheet";
import { MeetingStatePill } from "@/components/meeting/meeting-state-pill";
import {
  AgendaDetails,
  type AgendaFrame,
} from "@/components/agenda/agenda-view";
import { editorAgenda } from "@/lib/agenda/model";
import { OverflowMenu } from "@/components/overflow-menu";
import { MoveIcon } from "@/components/ui-icons";
// dnd-kit modifier: keep only the vertical movement of the dragged card.
const lockVerticalAxis: Modifier = ({ transform }) => ({ ...transform, x: 0 });

export function MeetingEditor({
  initial,
  catalog: baseCatalog,
  demo = false,
  practice,
  initialBlock,
  unavailability = [],
  canCreatePerson = demo,
  canPublish = true,
  canShare = false,
  pickerData = null,
  preacher = { canSee: true, canHide: false },
  teamPosts = {},
  slidesShare = null,
  initialReview = null,
  tabs,
  backLink,
  headerNotes,
  shareAction,
  statusLine,
  userId = null,
  simple = false,
  publicAgenda = null,
}: {
  initial: EditorSnapshot;
  catalog: Catalog;
  demo?: boolean;
  /** «Modo práctica»: a demo that moves on once it is «published». */
  practice?: { onPublished: (snapshot: EditorSnapshot) => void };
  initialBlock?: string;
  // «Crear persona» needs the directory create permission (`assign`).
  canCreatePerson?: boolean;
  // Drafting and publishing are separate permissions; the database enforces it.
  canPublish?: boolean;
  /** Whether «Compartir» is offered after publishing. */
  canShare?: boolean;
  // Who can, per team, for the saved date. Null without that reading.
  pickerData?: PickerData | null;
  /** preacher_controls: who may see the name and who may hide it. */
  preacher?: Preacher;
  /** The team's posts of the meeting by team, for the activity sheet. */
  teamPosts?: Record<string, TeamPosts>;
  /** Who may pass message slides to Multimedia: the marked activity keys. */
  slidesShare?: { meetingId: string; marked: string[] } | null;
  // Pending or returned review of the draft (S6); null when there is none.
  initialReview?: MeetingReview;
  tabs?: React.ReactNode;
  /** «‹ Reuniones»: on phones it shares the row with «···» and «Publicar». */
  backLink?: React.ReactNode;
  /** Series and one-off notices of the screen, under that row. */
  headerNotes?: React.ReactNode;
  // «Compartir programa» inside «Más acciones», when the person can share.
  shareAction?: React.ReactNode;
  /** «Qué falta»: the coverage line under the title (Preparar › Programa). */
  statusLine?: React.ReactNode;
  // Signed-in person: keys the local copy of unsaved changes. Null in the demo.
  userId?: string | null;
  // Marked days of people the session can assign (dates only, no notes).
  unavailability?: { person_id: string; starts_on: string; ends_on: string }[];
  /**
   * Plan 4.3 (DECISIONS 25/11/2026, «Ensayos unificados con la reunión»):
   * «el mismo editor, en un modo simple para el Responsable». Solo actividades
   * y minutos; sin catálogo, personas, canciones ni revisiones.
   */
  simple?: boolean;
  // Whether /reuniones/[id] has something to show. Null: this meeting never has
  // a public agenda (rehearsal or parallel program).
  publicAgenda?: boolean | null;
}) {
  const mobile = useMobileLayout();
  // A publish in this visit replaces what the server answered on load.
  const [publishedPublic, setPublishedPublic] = useState<boolean | null>(null);
  // People created from the editor join the catalog without a reload.
  const [createdPeople, setCreatedPeople] = useState<CatalogItem[]>([]);
  // Index of the guest being turned into a directory person.
  const [converting, setConverting] = useState<number | null>(null);
  // Links pasted into a block join the catalog without a reload.
  const [createdLinks, setCreatedLinks] = useState<Catalog["resources"]>([]);
  // Messages created in an activity join the catalog the same way.
  const [createdMessages, setCreatedMessages] = useState<Catalog["messages"]>(
    [],
  );
  const catalog = useMemo(
    () => ({
      ...baseCatalog,
      people: [...baseCatalog.people, ...createdPeople],
      resources: [...baseCatalog.resources, ...createdLinks],
      messages: [...baseCatalog.messages, ...createdMessages],
    }),
    [baseCatalog, createdPeople, createdLinks, createdMessages],
  );
  const [confirmDialog, confirm] = useConfirm();
  const [reasonDialog, askReason] = useReasonPrompt();
  const [review, setReview] = useState<MeetingReview>(initialReview);
  const details = useDetailStack<AgendaFrame>();
  const editBefore = useRef<EditorSnapshot | null>(null);
  const [snapshot, setSnapshot] = useState(initial);
  const [selected, setSelected] = useState(
    initial.blocks.find((b) => b.clientKey === initialBlock)?.clientKey ??
      initial.blocks[0]?.clientKey ??
      "",
  );
  const [busy, setBusy] = useState(false);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const pending = useRef(false);
  const autosave = useRef<() => Promise<boolean>>(async () => false);
  // Moves requested while a save is in flight. They are shown optimistically
  // and replayed, in order, on top of the persisted result (never on a stale
  // version). A failed save discards them together with its rollback.
  const queuedMoves = useRef<{ key: string; target: number }[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  // Only a failed save pauses the silent autosave; other errors do not.
  const [saveFailed, setSaveFailed] = useState(false);
  // The server may or may not have written the last save.
  const [unconfirmed, setUnconfirmed] = useState(false);
  // Somebody else saved first: only a reload gets out of it.
  const [conflict, setConflict] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [justPublished, setJustPublished] = useState(false);
  const [notified, setNotified] = useState<PublishNotified | null>(null);
  const [failDemo, setFailDemo] = useState(false);
  const duplicateSheet = useRef<HTMLDialogElement>(null);
  const templateSheet = useRef<HTMLDialogElement>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  // Position where the picker inserts (null = at the end).
  const [insertAt, setInsertAt] = useState<number | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [partsToken, setPartsToken] = useState<{
    key: string;
    n: number;
  } | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>("datos");
  const router = useRouter();
  const [keyboardDrag, setKeyboardDrag] = useState<{
    key: string;
    target: number;
  } | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 7 } }),
    // The handle has touch-action: none, so it never scrolls: a short distance
    // starts the drag without the wait a delay would add.
    useSensor(TouchSensor, {
      activationConstraint: { distance: 4 },
    }),
  );
  const times = plannedTimes(snapshot.metadata, snapshot.blocks);
  const active = snapshot.blocks.find((b) => b.clientKey === selected);
  const activeFree = active ? isFreeBlock(active) : false;
  const activeHeader = active ? isHeaderBlock(active) : false;
  // Free time and section headers carry no activity details.
  const activeLean = activeFree || activeHeader;
  const currentType = catalog.blockTypes.find(
    (t) => t.id === active?.blockTypeId,
  );
  const [lastSaved, setLastSaved] = useState(initial);
  // EDIT-12: los arrastres (onDragOver) re-renderizan el componente; sin useMemo
  // cada render serializaba los dos snapshots. Ahora solo cuando cambia uno.
  const dirty = useMemo(
    () => JSON.stringify(snapshot) !== JSON.stringify(lastSaved),
    [snapshot, lastSaved],
  );
  const leaveDialog = useUnsavedChanges(dirty || busy, {}, { back: dirty });
  const totalMinutes =
    snapshot.blocks.reduce((total, block) => total + block.durationSeconds, 0) /
    60;
  const end = times.at(-1)?.end;
  const endLabel = end
    ? new Intl.DateTimeFormat("es-AR", {
        timeZone: snapshot.metadata.timezone,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(new Date(end))
    : "—";
  const endDate = end
    ? new Intl.DateTimeFormat("en-CA", {
        timeZone: snapshot.metadata.timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(end))
    : "";
  const returnToBlock = useRef<string | null>(null);
  const editStack = useDetailStack<string>(
    () => {
      if (busy) return false;
      if (
        editBefore.current &&
        JSON.stringify(snapshot) !== JSON.stringify(editBefore.current)
      ) {
        if (!window.confirm("¿Descartar los cambios de esta actividad?"))
          return false;
        setSnapshot(editBefore.current);
      }
      return true;
    },
    () => {
      const block = editorAgenda(editBefore.current ?? snapshot, catalog).find(
        (b) => b.id === returnToBlock.current,
      );
      if (block) details.push({ kind: "block", block });
    },
  );
  // V2 · etapa 7: guardado silencioso tras una pausa. Un guardado fallido frena
  // el reintento hasta que la persona guarde a mano. No corre mientras la hoja
  // «Editar actividad» está abierta (EDIT-2: «Cancelar» tiene que poder volver
  // atrás) ni mientras el diálogo de publicación espera (EDIT-1: la versión
  // que se publica no puede quedar vieja).
  const suspended = editStack.current !== null || publishing;
  useEffect(() => {
    if (!shouldAutosave({ dirty, busy: busy || suspended, saveFailed, demo }))
      return;
    const timer = setTimeout(() => void autosave.current(), AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [snapshot, dirty, busy, suspended, saveFailed, demo]);
  // Local copy of what has not reached the server (sheet open, failed save),
  // offered again if the page is reopened. Restoring only fills the editor.
  const backup = useEditorBackup({
    enabled: !demo,
    userId,
    initial,
    snapshot,
    lastSaved,
    dirty,
    busy,
    suspended,
    saveFailed,
    onRestore: (restored) => {
      setSnapshot(restored);
      setSelected((current) =>
        restored.blocks.some((b) => b.clientKey === current)
          ? current
          : (restored.blocks[0]?.clientKey ?? ""),
      );
    },
  });
  // Restoring replaces what is on screen: ask first if it changed meanwhile.
  async function restoreBackup() {
    if (
      (dirty || lastSaved.version !== initial.version) &&
      !(await confirm({
        title: "¿Restaurar la copia?",
        description: "Lo que cambiaste acá se pierde al restaurar.",
        confirmLabel: "Restaurar",
        cancelLabel: "Seguir editando",
      }))
    )
      return;
    backup.restore();
  }
  // Opened straight from the list: closing or saving goes back to the list, not
  // to the read-only summary (that one is only for edits started from it).
  function openEdit(key: string, tab: DetailTab = "datos") {
    returnToBlock.current = null;
    selectBlock(key, tab);
    editBefore.current = structuredClone(snapshot);
    editStack.push(key);
  }
  function closeEdit() {
    editStack.close(() => {
      const block = editorAgenda(editBefore.current ?? snapshot, catalog).find(
        (b) => b.id === returnToBlock.current,
      );
      if (block) details.push({ kind: "block", block });
    });
  }
  function selectBlock(key: string, tab: DetailTab = "datos") {
    setSelected(key);
    setDetailTab(tab);
    setConverting(null);
  }
  // EDIT-5: a retry of the same person after a network failure reuses the same
  // requestId, so the server's idempotency prevents creating them twice.
  const createRequest = useRef<{ key: string; id: string } | null>(null);
  // One id per copy: asking again for the same one after a lost answer opens
  // the copy already made. A finished copy forgets it.
  const copyRequest = useRef<{ key: string; id: string } | null>(null);
  function createRequestId(
    firstName: string,
    lastName: string,
    teamId: string | null,
  ) {
    const key = `${firstName}\u0000${lastName}\u0000${teamId ?? ""}`;
    if (createRequest.current?.key !== key)
      createRequest.current = { key, id: crypto.randomUUID() };
    return createRequest.current.id;
  }
  async function createLink(input: {
    url: string;
    title: string;
    note: string;
  }) {
    const created = demo
      ? {
          ok: true as const,
          id: crypto.randomUUID(),
          name: input.title,
          url: input.url,
        }
      : await createBlockLink(input).catch(() => ({
          ok: false as const,
          message:
            "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
        }));
    if (!created.ok) return { message: created.message };
    setCreatedLinks((list) => [
      ...list,
      {
        id: created.id,
        name: created.name,
        url: created.url,
        storagePath: null,
      },
    ]);
    return { id: created.id, name: created.name, url: created.url };
  }
  async function createMessage(
    input: MessageInput,
    savedId: string | undefined,
  ) {
    const result = await submitMessage(
      input,
      preacher,
      demo ? undefined : savedId,
      demo
        ? async () => ({
            ok: true,
            message: "",
            savedId: crypto.randomUUID(),
          })
        : (form) =>
            saveCatalogItem({ message: "" }, form).catch(() => ({
              message:
                "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
              savedId,
            })),
    );
    if ("added" in result)
      setCreatedMessages((list) => [
        ...list,
        { id: result.added.id, name: result.added.name },
      ]);
    return result;
  }
  // Directory add from the editor; the new person joins the catalog.
  async function createPerson(
    firstName: string,
    lastName: string,
    teamId: string | null,
  ) {
    const created = demo
      ? {
          ok: true as const,
          personId: crypto.randomUUID(),
          name: `${firstName} ${lastName}`,
        }
      : await quickCreatePerson({
          requestId: createRequestId(firstName, lastName, teamId),
          firstName,
          lastName,
          teamId,
        }).catch(() => ({
          ok: false as const,
          message:
            "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
        }));
    if (created.ok) createRequest.current = null;
    if (!created.ok) {
      setError(created.message);
      return null;
    }
    setCreatedPeople((list) => [
      ...list,
      { id: created.personId, name: created.name },
    ]);
    return created;
  }
  function addBlock(block: EditorBlock, index?: number) {
    setSnapshot((current) => ({
      ...current,
      blocks: insertBlockAt(current.blocks, block, index),
    }));
    selectBlock(block.clientKey);
    if (mobile) {
      editBefore.current = structuredClone(snapshot);
      returnToBlock.current = null;
      editStack.push(block.clientKey);
    }
    toast(
      isFreeBlock(block)
        ? "Tiempo libre agregado al borrador. Guardá para conservarlo."
        : isHeaderBlock(block)
          ? "Encabezado agregado al borrador. Guardá para conservarlo."
          : "Actividad agregada al borrador. Guardá para conservarlo.",
    );
  }
  /** Removes a block from the draft with an undo toast. */
  function removeWithUndo(key: string) {
    const { blocks, removed, index } = removeBlock(snapshot.blocks, key);
    if (!removed) return;
    setSnapshot((s) => ({ ...s, blocks: removeBlock(s.blocks, key).blocks }));
    // EDIT-9: keep the selection unless the removed block was the selected one;
    // then move to its neighbour, not always to the first block.
    setSelected((current) =>
      current === key
        ? (blocks[Math.min(index, blocks.length - 1)]?.clientKey ?? "")
        : current,
    );
    // The sheet was editing the block that just went: close it, no discard prompt.
    if (editStack.current === key) {
      editBefore.current = null;
      editStack.close();
    }
    toast(`${removed.name} se quitó del borrador.`, {
      action: {
        label: "Deshacer",
        onClick: () => {
          setSnapshot((s) =>
            s.blocks.some((b) => b.clientKey === removed.clientKey)
              ? s
              : { ...s, blocks: insertBlockAt(s.blocks, removed, index) },
          );
          setSelected(removed.clientKey);
        },
      },
    });
  }
  /** An empty block goes straight away; one with content explains first. */
  async function requestDelete(key: string) {
    const block = snapshot.blocks.find((b) => b.clientKey === key);
    if (!block) return;
    const { empty, lines } = describeBlockContent(block);
    if (empty) return removeWithUndo(key);
    const ok = await confirm({
      title: `¿Eliminar «${block.name}»?`,
      description: "Se quita con lo que tiene. Podés deshacerlo.",
      body: (
        <ul>
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ),
      confirmLabel: "Eliminar",
      cancelLabel: "Cancelar",
    });
    if (ok) removeWithUndo(key);
  }
  const setMeta = (patch: Partial<EditorSnapshot["metadata"]>) =>
    setSnapshot((s) => ({ ...s, metadata: { ...s.metadata, ...patch } }));
  const edit = (patch: Partial<EditorBlock>) => {
    setSnapshot((s) => ({
      ...s,
      blocks: s.blocks.map((b) =>
        b.clientKey === selected ? { ...b, ...patch } : b,
      ),
    }));
    setMessage("");
  };
  // Modo simple (plan 4.3): edita una actividad concreta sin seleccionarla.
  function editBlock(key: string, patch: Partial<EditorBlock>) {
    setSnapshot((s) => ({
      ...s,
      blocks: s.blocks.map((b) =>
        b.clientKey === key ? { ...b, ...patch } : b,
      ),
    }));
    setMessage("");
  }
  // Lead voice per song, set from the open row without selecting the block.
  const setSongLead = (
    key: string,
    songId: string,
    personId: string | null,
  ) => {
    setSnapshot((s) => ({
      ...s,
      blocks: s.blocks.map((b) => {
        if (b.clientKey !== key) return b;
        const songLeads = { ...b.songLeads };
        if (personId) songLeads[songId] = personId;
        else delete songLeads[songId];
        return { ...b, songLeads };
      }),
    }));
    setMessage("");
  };
  // «Agregar parte» in the row: same default part as the detail editor, and the
  // block duration follows the sum of its parts.
  const addPart = (key: string) => {
    setSnapshot((s) => ({
      ...s,
      blocks: s.blocks.map((b) => {
        if (b.clientKey !== key || b.parts.length >= 30) return b;
        // First part of an activity: same split as «Dividir en partes».
        if (!b.parts.length) return withPartsDuration(splitIntoParts(b));
        return withPartsDuration({
          ...b,
          parts: [
            ...b.parts,
            {
              clientKey: crypto.randomUUID(),
              title: `Parte ${b.parts.length + 1}`,
              personId: null,
              durationSeconds: 60,
              note: "",
              areaNotes: {},
            },
          ],
        });
      }),
    }));
    setPartsToken((t) => ({ key, n: (t?.n ?? 0) + 1 }));
    setMessage("");
  };
  const addParallel = (key: string) => {
    setSnapshot((s) => ({
      ...s,
      blocks: s.blocks.map((b) =>
        b.clientKey !== key
          ? b
          : {
              ...b,
              subactivities: [
                ...b.subactivities,
                {
                  clientKey: crypto.randomUUID(),
                  title: "Nueva actividad paralela",
                  teamId: null,
                  personId: null,
                  offsetSeconds: 0,
                  durationSeconds: Math.min(60, b.durationSeconds),
                  notes: "",
                  fieldSchema: [],
                  customFields: {},
                },
              ],
            },
      ),
    }));
    toast("Paralela agregada. Tocá la actividad para editarla.");
    setMessage("");
  };
  // Quick field: the name becomes a row at the end, without opening its detail
  // (first pass of the schedule: just names; times and people come after).
  const addQuick = (
    name: string,
    type: Catalog["blockTypes"][number] | null,
  ) => {
    setSnapshot((s) => ({
      ...s,
      blocks: insertBlockAt(s.blocks, {
        ...emptyBlock(name, type ?? undefined),
        name,
        durationSeconds: 300,
      }),
    }));
    setMessage("");
  };
  const openSheet = (at: number | null) => {
    setInsertAt(at);
    setSheetOpen(true);
  };
  // Section totals under each header and the activities still without somebody
  // in charge («Faltan N responsables»); Alabanza's shared leader counts as covered.
  const worshipView = useWorshipView();
  const sectionTotalsByKey = useMemo(
    () => sectionTotals(snapshot.blocks),
    [snapshot.blocks],
  );
  const coveredByWorship = (b: { blockTypeId: string | null }) => {
    const worship = worshipForBlock(worshipView, b.blockTypeId);
    return worship?.source === "shared" && !!worship.leaderName;
  };
  const toComplete = blocksToComplete(snapshot.blocks, coveredByWorship);
  const missingLabel = missingResponsiblesLabel(toComplete.length);
  const [completeStep, setCompleteStep] = useState(0);
  const goToComplete = () => {
    const target = toComplete[completeStep % toComplete.length];
    if (!target) return;
    setCompleteStep((n) => n + 1);
    const row = document.querySelector<HTMLElement>(
      `[data-drag-key="${target.clientKey}"]`,
    );
    row?.scrollIntoView({ block: "center" });
    // Straight to «Personas»: that is where who is in charge gets chosen.
    pickPeople(target.clientKey);
  };
  const pickPeople = (key: string) => {
    if (mobile) openEdit(key, "personas");
    else selectBlock(key, "personas");
  };
  const sheetAbove =
    insertAt === null
      ? snapshot.blocks[snapshot.blocks.length - 1]
      : snapshot.blocks[insertAt - 1];
  const sheetParent =
    sheetAbove && !isHeaderBlock(sheetAbove) && !isFreeBlock(sheetAbove)
      ? sheetAbove
      : null;
  const editSub = (
    index: number,
    patch: Partial<EditorBlock["subactivities"][number]>,
  ) => {
    if (!active) return;
    edit({
      subactivities: active.subactivities.map((sub, current) =>
        current === index ? { ...sub, ...patch } : sub,
      ),
    });
  };
  async function persist(
    next: EditorSnapshot,
    before = snapshot,
    publish = false,
    undo?: () => void,
    silent = false,
  ): Promise<boolean> {
    if (pending.current) return false;
    const validated = snapshotSchema.safeParse(next);
    if (!validated.success) {
      // No success notice may stay next to the error.
      toast.dismiss("editor-save");
      setMessage("");
      setError(validated.error.issues[0].message);
      setSaveFailed(true);
      setUnconfirmed(false);
      setConflict(false);
      return false;
    }
    pending.current = true;
    setBusy(true);
    setError("");
    setSaveFailed(false);
    setUnconfirmed(false);
    setConflict(false);
    setMessage("");
    // The save toast reflects the save in flight, never a previous success.
    if (!silent) toast.loading("Guardando…", { id: "editor-save" });
    const outcome = trackSaveOutcome({
      sent: next,
      send: () => saveMeeting(next, publish),
      read: () => readEditorSnapshot(next.meetingId),
    });
    const result = await optimisticSave(
      before,
      next,
      async (s) => {
        if (demo) {
          if (failDemo)
            throw new Error("Fallo simulado: se restauró el estado anterior.");
          return {
            ...s,
            version: s.version + 1,
            publishedRevisionId: publish
              ? crypto.randomUUID()
              : s.publishedRevisionId,
          };
        }
        return saveWithRecovery({
          send: outcome.send,
          read: outcome.read,
          sent: s,
          publish,
        });
      },
      setSnapshot,
    );
    if (result.ok) {
      setLastSaved(result.snapshot);
      // Publishing the draft closes its pending review (the database clears it).
      setJustPublished(publish && !demo);
      if (publish && !demo) {
        setNotified(null);
        void loadPublishNotified(result.snapshot.meetingId)
          .then(setNotified)
          .catch(() => {});
      }
      if (publish) practice?.onPublished(result.snapshot);
      if (publish) {
        setReview(null);
        setPublishedPublic(
          result.snapshot.blocks.some(
            (b) => b.visibility === "public" && !isHeaderBlock(b),
          ),
        );
      } else setReview(reviewAfterSave);
      // Success is transient; errors stay inline next to the work. The silent
      // autosave only updates the status next to the title.
      // Publishing says it in the page, with what to do next.
      if ((publish && !demo) || practice) toast.dismiss("editor-save");
      else if (!silent)
        toast.success(
          demo
            ? "Cambio simulado. No se guardaron datos reales."
            : publish
              ? "Cambios publicados."
              : "Borrador guardado. La agenda publicada no cambió.",
          // One save toast at a time: a newer save replaces the previous one.
          {
            id: "editor-save",
            action: undo ? { label: "Deshacer", onClick: undo } : undefined,
          },
        );
    } else {
      toast.dismiss("editor-save");
      setSaveFailed(true);
      setUnconfirmed(outcome.unconfirmed());
      setConflict(result.error === VERSION_CONFLICT_MESSAGE);
      setError(
        silent ? `No se pudo guardar solo. ${result.error}` : result.error,
      );
    }
    pending.current = false;
    setBusy(false);
    const queued = queuedMoves.current;
    queuedMoves.current = [];
    if (!queued.length) return result.ok;
    if (!result.ok) {
      // The queued moves are discarded: drop the «en cola» notice too.
      setMessage("");
      setSaveFailed(true);
      setError(
        `${result.error} Los movimientos pendientes también se descartaron.`,
      );
      return false;
    }
    const base = result.snapshot;
    const blocks = queued.reduce(
      (current, m) =>
        current.some((b) => b.clientKey === m.key)
          ? reorder(current, m.key, m.target)
          : current,
      base.blocks,
    );
    return persist({ ...base, blocks }, base);
  }
  function requestMove(key: string, target: number, undoable = true) {
    if (pending.current) {
      queuedMoves.current.push({ key, target });
      setSnapshot((s) => ({ ...s, blocks: reorder(s.blocks, key, target) }));
      setMessage(
        "Movimiento en cola: se guarda al terminar el guardado actual.",
      );
      return;
    }
    const from = snapshot.blocks.findIndex((b) => b.clientKey === key);
    void persist(
      { ...snapshot, blocks: reorder(snapshot.blocks, key, target) },
      snapshot,
      false,
      undoable ? () => latest.current.requestMove(key, from, false) : undefined,
    );
  }
  async function move(key: string, offset: number) {
    const index = snapshot.blocks.findIndex((b) => b.clientKey === key);
    requestMove(key, index + offset);
  }
  function keyboardToggle(key: string) {
    if (keyboardDrag?.key === key) {
      const before = snapshot.blocks.findIndex(
        (block) => block.clientKey === key,
      );
      const target = keyboardDrag.target;
      setKeyboardDrag(null);
      if (before !== target) requestMove(key, target);
      return;
    }
    const index = snapshot.blocks.findIndex((block) => block.clientKey === key);
    if (index >= 0) setKeyboardDrag({ key, target: index });
  }
  function keyboardMove(key: string, offset: number) {
    setKeyboardDrag((current) =>
      current?.key === key
        ? {
            key,
            target: Math.max(
              0,
              Math.min(snapshot.blocks.length - 1, current.target + offset),
            ),
          }
        : current,
    );
  }
  function dragEnd(event: DragEndEvent) {
    setDragOverId(null);
    setDragging(false);
    if (!event.over || event.active.id === event.over.id) return;
    const target = snapshot.blocks.findIndex(
      (b) => b.clientKey === event.over?.id,
    );
    if (target < 0) return;
    requestMove(String(event.active.id), target);
  }

  // Toast actions run after later renders: read the current handlers.
  const latest = useRef({ requestMove });
  // Siempre guarda el estado más reciente, no el de cuando se armó el temporizador.
  autosave.current = () => persist(snapshot, snapshot, false, undefined, true);
  useEffect(() => {
    latest.current = { requestMove };
  });
  const unavailable = unavailableOn(unavailability, snapshot.metadata.date);
  const headingSummary = editorHeadingSummary({
    title: snapshot.metadata.title,
    date: snapshot.metadata.date,
    startLocalTime: snapshot.metadata.startLocalTime,
    endLabel,
    endDate,
    totalMinutes,
    published: Boolean(snapshot.publishedRevisionId),
    unpublishedChanges:
      snapshot.revisionId !== null &&
      snapshot.revisionId !== snapshot.publishedRevisionId,
    busy,
    dirty,
    saveFailed,
    unconfirmed,
    compact: mobile,
    autosave: !demo,
  });
  const saveState = editorSaveState({
    published: Boolean(snapshot.publishedRevisionId),
    unpublishedChanges:
      snapshot.revisionId !== null &&
      snapshot.revisionId !== snapshot.publishedRevisionId,
    busy,
    dirty,
    saveFailed,
    unconfirmed,
    conflict,
    autosave: !demo,
  });
  // Where the draft saves itself the state is said as text; the button only
  // stays for the demo, an unconfirmed save and «Reintentar».
  const saveControl =
    saveState.save.kind === "status" ? (
      <span
        className="editor-save-status"
        data-failed={saveState.failureLabel ? "" : undefined}
        role="status"
        aria-live="polite"
      >
        {saveState.save.label}
      </span>
    ) : (
      <>
        {saveState.failureLabel && (
          <span className="editor-save-status" data-failed="" role="alert">
            {saveState.failureLabel}
          </span>
        )}
        <Button
          disabled={saveState.save.disabled}
          // On phones «Publicar» is the only filled button.
          variant={
            !mobile && (dirty || saveState.save.failed) ? "default" : "outline"
          }
          onClick={() => void persist(snapshot)}
        >
          {saveState.save.label}
        </Button>
      </>
    );
  const saveNote = saveState.note && (
    <span className="editor-save-status">{saveState.note}</span>
  );
  const publish = publishAction({
    canPublish,
    busy,
    blockCount: snapshot.blocks.length,
  });
  // Shown in both layouts when the session cannot publish.
  const publishNote = publish.note && (
    <p className="editor-publication-note" role="note">
      {publish.note}
    </p>
  );
  // With an unconfirmed save or somebody else's version, reloading is the way to see what is stored.
  const errorNotice = error && (
    <div className="notice error" role="alert">
      <p>{error}</p>
      {conflict && dirty && <p>Lo que cambiaste acá se pierde al recargar.</p>}
      {(unconfirmed || conflict) && (
        <div className="meeting-row-actions">
          <Button variant="outline" onClick={() => window.location.reload()}>
            {conflict ? "Recargar" : "Recargar para comprobar"}
          </Button>
        </div>
      )}
    </div>
  );
  const reviewNode = !demo && (
    <ReviewPanel
      meetingId={snapshot.meetingId}
      version={snapshot.version}
      review={review}
      onReview={setReview}
      canPublish={canPublish}
      dirty={dirty}
      busy={busy}
      blockCount={snapshot.blocks.length}
      revisionId={snapshot.revisionId}
      publishedRevisionId={snapshot.publishedRevisionId}
      timezone={snapshot.metadata.timezone}
    />
  );
  async function requestPublish() {
    setPublishing(true);
    try {
      await askPublish();
    } finally {
      setPublishing(false);
    }
  }
  /** Returns why it failed, for the sheet to say it; null when copied. */
  async function duplicate(copy: {
    title: string;
    date: string;
    startLocalTime: string;
    options: CopyOptions;
  }) {
    if (pending.current) return "Esperá a que termine de guardar.";
    const change = {
      title: copy.title,
      date: copy.date,
      startLocalTime: copy.startLocalTime,
    };
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      if (demo) {
        const next = copyForPreview(snapshot, copy.options, change);
        setSnapshot(next);
        setLastSaved(next);
        setSelected(next.blocks[0]?.clientKey ?? "");
        setMessage("Copia ficticia creada; confirmaciones pendientes.");
        return null;
      }
      if (dirty) return "Guardá el borrador antes de duplicarlo.";
      const key = JSON.stringify([change, copy.options]);
      if (copyRequest.current?.key !== key)
        copyRequest.current = { key, id: crypto.randomUUID() };
      const copied = await duplicateMeeting(
        snapshot.meetingId,
        { ...snapshot.metadata, ...change },
        copy.options,
        copyRequest.current.id,
      );
      if (!copied.ok) return copied.message;
      copyRequest.current = null;
      // With people copied, the copy says which posts stayed free and why.
      const from =
        copy.options.structure && copy.options.responsibles
          ? `?copiada=${snapshot.meetingId}`
          : "";
      router.push(`/cronograma/${copied.meetingId}${from}`);
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : "No se pudo duplicar.";
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function askPublish() {
    const current = snapshot;
    // Destinatarios y pendientes conocidos. Sin permiso para ver el resumen se
    // publica con el texto de siempre; cualquier otro fallo pide reintentar.
    const firstPublish = !current.publishedRevisionId;
    // The same count as the «Faltan N responsables» button.
    const withoutResponsible = blocksToComplete(
      current.blocks,
      coveredByWorship,
    ).length;
    let notice: {
      review: string[];
      facts: string[];
      title?: string;
      confirmLabel?: string;
    } = {
      review: withoutResponsible
        ? [withoutResponsibleLine(withoutResponsible)]
        : [],
      facts: ["Los cambios reemplazan la agenda que ven los lectores."],
    };
    // EDIT-13: both reads are independent, so they run together.
    const [preview, published] = demo
      ? [null, null]
      : await Promise.all([
          loadPublishPreview(current.meetingId),
          loadPublishedBlocks(current.meetingId),
        ]);
    const move =
      published?.ok &&
      published.date &&
      published.date !== current.metadata.date
        ? { from: published.date, to: current.metadata.date }
        : undefined;
    if (preview) {
      if (preview.ok)
        notice = describePublish(preview.preview, move, {
          withoutResponsible,
          firstPublish,
        });
      else if (preview.message !== "forbidden") {
        setError(preview.message);
        return;
      }
    }
    const retry = comparisonRetry(published);
    if (retry) {
      if (await confirm(retry)) void askPublish();
      return;
    }
    let changesTable: React.ReactNode = undefined;
    if (published) {
      if (published.ok && published.blocks.length) {
        const changes = diffBlocks(
          published.blocks,
          current.blocks
            .filter((b) => b.kind !== "header")
            .map((b) => ({
              clientKey: b.clientKey,
              name: b.name,
              durationSeconds: b.durationSeconds,
            })),
        );
        if (changes.length)
          changesTable = (
            <table className="publish-diff">
              <caption>Qué cambia</caption>
              <thead>
                <tr>
                  <th>Actividad</th>
                  <th>Publicado</th>
                  <th>Ahora</th>
                </tr>
              </thead>
              <tbody>
                {changes.map((c) => (
                  <tr key={c.key}>
                    <td>{c.name}</td>
                    <td>{c.before}</td>
                    <td>{c.after}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          );
      }
    }
    if (
      await confirm(
        demo
          ? {
              title: "¿Simular publicación?",
              description: "No se modifican datos reales.",
              confirmLabel: "Simular publicación",
              cancelLabel: "Seguir editando",
            }
          : {
              title: notice.title ?? publishTitle(move, firstPublish),
              description: (
                <>
                  {notice.review.length > 0 && (
                    <div className="publish-review">
                      <strong>Para revisar</strong>
                      <ul>
                        {notice.review.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {notice.facts.map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                </>
              ),
              body: changesTable,
              confirmLabel:
                notice.confirmLabel ??
                publishConfirmLabel(notice.review.length),
              cancelLabel: "Seguir editando",
            },
      )
    )
      void persist(current, current, true);
  }
  const secondaryActions = (
    <>
      {shareAction}
      {!demo && (
        <Link
          className="button button-ghost"
          href={`/cronograma/${snapshot.meetingId}/ver`}
        >
          Ver sin editar
        </Link>
      )}
      <Button
        variant="ghost"
        onClick={(event) => {
          event.currentTarget.closest("details")?.removeAttribute("open");
          duplicateSheet.current?.showModal();
        }}
      >
        Duplicar reunión
      </Button>
      {!demo && (
        <Button
          variant="ghost"
          onClick={(event) => {
            event.currentTarget.closest("details")?.removeAttribute("open");
            templateSheet.current?.showModal();
          }}
        >
          Guardar como plantilla
        </Button>
      )}
    </>
  );
  // «Modo práctica» says it under the title, through `statusLine`.
  const demoNotice = demo && !practice && (
    <div className="notice editor-demo-notice">
      <strong>Demostración con datos ficticios</strong>
      <p>Es solo una prueba: no se guardan ni publican datos reales.</p>
      <label>
        <input
          type="checkbox"
          checked={failDemo}
          onChange={(e) => setFailDemo(e.target.checked)}
        />{" "}
        Simular fallo al guardar para probar rollback
      </label>
    </div>
  );
  const metadataPanel = (
    <details className="panel editor-metadata">
      <summary>
        <strong>{headingSummary.schedule}</strong>
        <span className="muted">
          {mobile ? "Tocá para cambiar" : "Clic para cambiar"}
        </span>
      </summary>
      <fieldset disabled={busy} className="field-grid">
        <label className="field">
          Título
          <input
            value={snapshot.metadata.title}
            maxLength={200}
            onChange={(e) => setMeta({ title: e.target.value })}
          />
        </label>
        <label className="field">
          Fecha
          <input
            type="date"
            value={snapshot.metadata.date}
            onChange={(e) => setMeta({ date: e.target.value })}
          />
        </label>
        <label className="field">
          Hora de inicio
          <input
            type="time"
            value={snapshot.metadata.startLocalTime}
            onChange={(e) => setMeta({ startLocalTime: e.target.value })}
          />
        </label>
        <label className="field">
          Zona horaria
          <select
            value={snapshot.metadata.timezone}
            onChange={(e) => setMeta({ timezone: e.target.value })}
          >
            <option value={DEFAULT_TIMEZONE}>Buenos Aires (Argentina)</option>
            {snapshot.metadata.timezone !== DEFAULT_TIMEZONE && (
              <option value={snapshot.metadata.timezone}>
                {snapshot.metadata.timezone}
              </option>
            )}
          </select>
        </label>
        {[
          ["meetingTypeId", "Tipo", catalog.meetingTypes],
          ["seriesId", "Serie", catalog.series],
        ].map(([key, label, items]) => (
          <label className="field" key={key as string}>
            {label as string}
            <select
              value={
                snapshot.metadata[key as "meetingTypeId" | "seriesId"] ?? ""
              }
              onChange={(e) =>
                setMeta({ [key as string]: e.target.value || null })
              }
            >
              <option value="">Sin seleccionar</option>
              {(items as CatalogItem[]).map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </select>
          </label>
        ))}
      </fieldset>
    </details>
  );
  // Plan 4.3: el Responsable edita el ensayo de su equipo con este mismo editor,
  // en modo simple (actividades y minutos). Las guardas del servidor son las
  // mismas: versión, reunión abierta y `can_edit_rehearsal`.
  if (simple)
    return (
      <>
        {tabs}
        <div className="page-heading page-heading-detail editor-heading">
          <div className="page-heading-title">
            <h1>{snapshot.metadata.title}</h1>
            <div className="editor-mobile-state">
              <span className="editor-mobile-schedule">
                {headingSummary.schedule}
              </span>
              <MeetingStatePill {...saveState.publication} />
            </div>
          </div>
          <div className="editor-toolbar page-heading-actions">
            <span
              className="editor-save-state"
              aria-live="polite"
              data-dirty={dirty || undefined}
            >
              {saveState.failureLabel ??
                saveState.note ??
                (saveState.save.kind === "status"
                  ? saveState.save.label
                  : "Guardado")}
            </span>
            <Button
              disabled={busy || !dirty}
              variant={dirty ? "default" : "outline"}
              onClick={() => void persist(snapshot)}
            >
              Guardar
            </Button>
            <Button
              disabled={publish.disabled}
              variant={saveState.publishPrimary ? "default" : "outline"}
              onClick={() => void requestPublish()}
            >
              Publicar
            </Button>
          </div>
        </div>
        {backup.offered && (
          <div className="notice" role="status">
            <p>Recuperamos cambios sin guardar de tu última sesión.</p>
            <div className="meeting-row-actions">
              <Button onClick={() => void restoreBackup()}>Restaurar</Button>
              <Button variant="outline" onClick={backup.discard}>
                Descartar
              </Button>
            </div>
          </div>
        )}
        {errorNotice}
        {message && (
          <p className="notice" role="status">
            {message}
          </p>
        )}
        {metadataPanel}
        <section className="panel timeline-panel">
          <div className="section-title">
            <h2>Actividades</h2>
          </div>
          <ol className="editor-timeline">
            {snapshot.blocks.map((block, index) => (
              <li key={block.clientKey} className="meeting-row">
                <label className="field">
                  Actividad
                  <input
                    value={block.name}
                    maxLength={200}
                    disabled={busy}
                    aria-label={`Actividad ${index + 1}`}
                    onChange={(e) =>
                      editBlock(block.clientKey, { name: e.target.value })
                    }
                  />
                </label>
                <label className="field">
                  Minutos
                  <input
                    type="number"
                    min={1}
                    max={600}
                    disabled={busy}
                    value={Math.round(block.durationSeconds / 60)}
                    aria-label={`Minutos de ${block.name || `la actividad ${index + 1}`}`}
                    onChange={(e) =>
                      editBlock(block.clientKey, {
                        durationSeconds:
                          Math.min(
                            600,
                            Math.max(1, Number(e.target.value) || 1),
                          ) * 60,
                      })
                    }
                  />
                </label>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => removeWithUndo(block.clientKey)}
                >
                  Quitar
                </Button>
              </li>
            ))}
          </ol>
          {(() => {
            const addRehearsalActivity = (
              <Button
                type="button"
                disabled={busy}
                variant="outline"
                onClick={() =>
                  addBlock({
                    ...emptyBlock("Nueva actividad"),
                    durationSeconds: 30 * 60,
                    visibility: "internal",
                  })
                }
              >
                <Plus size={18} /> Agregar actividad
              </Button>
            );
            return snapshot.blocks.length ? (
              addRehearsalActivity
            ) : (
              <EmptyState
                title="Todavía no hay actividades"
                hint="Agregá la primera del ensayo."
                action={addRehearsalActivity}
              />
            );
          })()}
        </section>
        {confirmDialog}
        {leaveDialog}
      </>
    );
  const publishedNext = justPublished &&
    !dirty &&
    snapshot.revisionId === snapshot.publishedRevisionId && (
      <PublishedNext
        meetingId={snapshot.meetingId}
        canShare={canShare}
        notified={notified}
      />
    );
  return (
    <>
      {mobile ? (
        <>
          <div className="editor-mobile-heading">
            <section
              className="page-heading page-heading-detail editor-mobile-actions"
              aria-label="Acciones del cronograma"
            >
              {backLink}
              <div className="page-heading-actions">
                {canPublish && (
                  <Button
                    disabled={publish.disabled}
                    variant={saveState.publishPrimary ? "default" : "outline"}
                    aria-describedby={
                      snapshot.blocks.length ? undefined : "publish-reason"
                    }
                    onClick={() => void requestPublish()}
                  >
                    {demo ? "Simular publicación" : "Publicar"}
                  </Button>
                )}
                <OverflowMenu panelClassName="secondary-content">
                  {secondaryActions}
                </OverflowMenu>
              </div>
            </section>
            {headerNotes}
            <h1>{snapshot.metadata.title}</h1>
            <div className="editor-mobile-state">
              <span className="editor-mobile-schedule">
                {headingSummary.schedule}
              </span>
              <span aria-live="polite">
                <MeetingStatePill {...saveState.publication} />
              </span>
              {saveNote}
              {saveControl}
            </div>
            {canPublish && !snapshot.blocks.length && (
              <p id="publish-reason" className="editor-publish-reason">
                {PUBLISH_BLOCKED_REASON}
              </p>
            )}
            {publishNote}
            {reviewNode}
          </div>
          {publishedNext}
          {tabs}
          {statusLine}
        </>
      ) : (
        <>
          {backLink}
          {headerNotes}
          {tabs}
          <div className="page-heading editor-heading">
            <div>
              <h1>{snapshot.metadata.title}</h1>
              <div className="editor-save-line" aria-live="polite">
                <MeetingStatePill {...saveState.publication} />
                {saveNote}
              </div>
              {publishNote}
              {reviewNode}
            </div>
            <div className="editor-toolbar">
              {saveControl}
              {canPublish && (
                <Button
                  disabled={publish.disabled}
                  variant={saveState.publishPrimary ? "default" : "outline"}
                  onClick={() => void requestPublish()}
                >
                  {demo ? "Simular publicación" : "Publicar"}
                </Button>
              )}
              <OverflowMenu panelClassName="secondary-content">
                {secondaryActions}
              </OverflowMenu>
            </div>
          </div>
          {publishedNext}
          {statusLine}
        </>
      )}
      {mobile && initialBlock && (
        <Button variant="outline" onClick={() => openEdit(selected)}>
          Editar actividad seleccionada
        </Button>
      )}
      {pickerOpen && (
        <BlockPicker
          types={catalog.blockTypes}
          onClose={() => {
            setPickerOpen(false);
            setInsertAt(null);
          }}
          onCreate={(typeId, name, seconds) => {
            addBlock(
              {
                ...emptyBlock(
                  name,
                  catalog.blockTypes.find((type) => type.id === typeId),
                ),
                name,
                durationSeconds: seconds,
              },
              insertAt ?? undefined,
            );
            setPickerOpen(false);
            setInsertAt(null);
          }}
        />
      )}
      <AddSheet
        open={sheetOpen}
        parent={sheetParent ? { name: sheetParent.name } : null}
        templates={catalog.blockTemplates ?? []}
        busy={busy}
        onClose={() => setSheetOpen(false)}
        onPart={() => sheetParent && addPart(sheetParent.clientKey)}
        onParallel={() => sheetParent && addParallel(sheetParent.clientKey)}
        onType={() => setPickerOpen(true)}
        onPredefined={(key) =>
          addBlock(predefinedBlock(key), insertAt ?? undefined)
        }
        onTemplate={(templateId) => {
          const template = catalog.blockTemplates?.find(
            (t) => t.id === templateId,
          );
          if (template)
            addBlock(
              blockFromTemplate(template.definition),
              insertAt ?? undefined,
            );
        }}
        onFree={() => addBlock(freeBlock(), insertAt ?? undefined)}
        onHeader={() => addBlock(headerBlock(), insertAt ?? undefined)}
      />
      {!mobile && demoNotice}
      {backup.offered && (
        <div className="notice" role="status">
          <p>Recuperamos cambios sin guardar de tu última sesión.</p>
          <div className="meeting-row-actions">
            <Button onClick={() => void restoreBackup()}>Restaurar</Button>
            <Button variant="outline" onClick={backup.discard}>
              Descartar
            </Button>
          </div>
        </div>
      )}
      {backup.stale && (
        <div className="notice" role="status">
          <p>Otra persona guardó cambios; tu copia no se puede restaurar.</p>
          <div className="meeting-row-actions">
            <Button variant="outline" onClick={backup.discard}>
              Descartar
            </Button>
          </div>
        </div>
      )}
      {errorNotice}
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      {!mobile && metadataPanel}
      <div className="editor-layout">
        <section className="panel timeline-panel">
          <div className="section-title">
            <h2>Actividades</h2>
            <div className="editor-add-actions desktop-editor-control">
              <Button
                type="button"
                disabled={busy}
                onClick={() => openSheet(null)}
              >
                <Plus size={18} />
                Agregar
              </Button>
            </div>
          </div>
          <p className="visually-hidden" aria-live="polite" aria-atomic="true">
            {keyboardDrag
              ? `Moviendo ${snapshot.blocks.find((block) => block.clientKey === keyboardDrag.key)?.name}. Destino: posición ${keyboardDrag.target + 1} de ${snapshot.blocks.length}. Espacio confirma; Escape cancela.`
              : ""}
          </p>
          <DndContext
            id="editor-blocks"
            sensors={sensors}
            accessibility={{
              screenReaderInstructions: {
                draggable:
                  "Para mover una actividad, presioná Espacio, usá las flechas y confirmá con Espacio. Escape cancela.",
              },
              announcements: {
                onDragStart: ({ active }) =>
                  `Moviendo ${snapshot.blocks.find((block) => block.clientKey === active.id)?.name ?? "actividad"}.`,
                onDragOver: ({ over }) =>
                  over
                    ? `Destino: posición ${snapshot.blocks.findIndex((block) => block.clientKey === over.id) + 1} de ${snapshot.blocks.length}.`
                    : "Fuera de la lista.",
                onDragEnd: ({ active, over }) =>
                  over
                    ? `${snapshot.blocks.find((block) => block.clientKey === active.id)?.name ?? "Actividad"} soltada en posición ${snapshot.blocks.findIndex((block) => block.clientKey === over.id) + 1}.`
                    : "Movimiento cancelado.",
                onDragCancel: () => "Movimiento cancelado.",
              },
            }}
            collisionDetection={closestCenter}
            // The list only reorders vertically: pin the card to that axis so
            // it does not slide sideways under the finger.
            modifiers={[lockVerticalAxis]}
            onDragStart={() => setDragging(true)}
            onDragOver={(event) =>
              setDragOverId(event.over ? String(event.over.id) : null)
            }
            onDragCancel={() => {
              setDragOverId(null);
              setDragging(false);
            }}
            onDragEnd={dragEnd}
          >
            <SortableContext
              items={snapshot.blocks.map((b) => b.clientKey)}
              strategy={verticalListSortingStrategy}
            >
              {toComplete.length > 0 && (
                <button
                  type="button"
                  className="editor-to-complete"
                  onClick={goToComplete}
                >
                  <span>{missingLabel}</span>
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              )}
              <ol
                className="editor-timeline"
                data-dragging={dragging || undefined}
                data-drag-over={
                  keyboardDrag
                    ? snapshot.blocks[keyboardDrag.target]?.clientKey
                    : (dragOverId ?? undefined)
                }
              >
                {snapshot.blocks.map((b, index) => (
                  <Fragment key={b.clientKey}>
                    <SortableBlock
                      block={b}
                      onDelete={() => requestDelete(b.clientKey)}
                      typeName={
                        catalog.blockTypes.find(
                          (type) => type.id === b.blockTypeId,
                        )?.name
                      }
                      people={catalog.people}
                      songs={catalog.songs}
                      onSongLead={(songId, personId) =>
                        setSongLead(b.clientKey, songId, personId)
                      }
                      onAddPart={() => addPart(b.clientKey)}
                      sectionTotal={sectionTotalsByKey.get(b.clientKey)}
                      onDuration={(seconds) =>
                        editBlock(b.clientKey, { durationSeconds: seconds })
                      }
                      partsOpenToken={
                        partsToken?.key === b.clientKey ? partsToken.n : 0
                      }
                      time={times[index]}
                      index={index}
                      count={snapshot.blocks.length}
                      selected={selected === b.clientKey}
                      busy={busy}
                      keyboardActive={keyboardDrag?.key === b.clientKey}
                      keyboardTarget={
                        keyboardDrag
                          ? keyboardDrag.target === index
                          : dragOverId === b.clientKey
                      }
                      onKeyboardToggle={() => keyboardToggle(b.clientKey)}
                      onKeyboardMove={(offset) =>
                        keyboardMove(b.clientKey, offset)
                      }
                      onKeyboardCancel={() => setKeyboardDrag(null)}
                      onSelect={() => {
                        if (mobile) openEdit(b.clientKey);
                        else selectBlock(b.clientKey);
                      }}
                      onPickPeople={() => pickPeople(b.clientKey)}
                      onMove={(offset) => void move(b.clientKey, offset)}
                    />
                    {index < snapshot.blocks.length - 1 && (
                      <li className="editor-insert-row">
                        <button
                          type="button"
                          disabled={busy}
                          aria-label={`Agregar después de ${b.name}`}
                          onClick={() => openSheet(index + 1)}
                        >
                          <Plus size={16} aria-hidden="true" />
                          <span className="visually-hidden">Agregar aquí</span>
                        </button>
                      </li>
                    )}
                  </Fragment>
                ))}
              </ol>
            </SortableContext>
          </DndContext>
          {mobile && snapshot.blocks.length > 0 && (
            <p className="editor-end-forecast">
              <Clock size={18} aria-hidden="true" />
              {headingSummary.endForecast}
            </p>
          )}
          {(() => {
            // Under the message when the list is empty, at its foot otherwise.
            const addBlocks = (
              <div className="editor-add">
                <QuickAdd
                  types={catalog.blockTypes}
                  busy={busy}
                  onAdd={addQuick}
                  onMore={() => openSheet(null)}
                />
              </div>
            );
            return snapshot.blocks.length ? (
              addBlocks
            ) : (
              <EmptyState
                title="Todavía no hay actividades"
                hint="Agregá la primera de la reunión."
                action={addBlocks}
              />
            );
          })()}
          <details className="page-help">
            <summary>Cómo funciona</summary>
            <dl className="facts">
              <dt>Mover</dt>
              <dd>
                Arrastrá la manija{" "}
                <MoveIcon size={16} className="drag-help-icon" />, o con teclado
                Espacio y flechas. Tocar una actividad abre el detalle.
              </dd>
              <dt>Borrador</dt>
              <dd>
                Lo que guardás queda en borrador; la reunión publicada no cambia
                hasta que se publique.
              </dd>
            </dl>
          </details>
        </section>
        <EditorDetail
          mobile={mobile}
          open={Boolean(editStack.current)}
          busy={busy}
          error={error}
          title={active?.name || "Editar actividad"}
          subtitle={
            active && !activeLean
              ? editorDetailSubtitle(
                  active.name,
                  currentType?.name,
                  editorAgenda(snapshot, catalog).find(
                    (b) => b.id === active.clientKey,
                  )?.start,
                  active.durationSeconds,
                )
              : undefined
          }
          onClose={closeEdit}
          onSave={async () => {
            // Before = now: a failed save keeps what was typed in the sheet (EDIT-3).
            if (await persist(snapshot, snapshot)) {
              editBefore.current = null;
              editStack.close(() => {
                const block = editorAgenda(snapshot, catalog).find(
                  (b) => b.id === returnToBlock.current,
                );
                if (block) details.push({ kind: "block", block });
              });
            }
          }}
        >
          <DetailPanel
            active={active}
            activeFree={activeFree}
            activeHeader={activeHeader}
            activeLean={activeLean}
            askReason={askReason}
            busy={busy}
            canCreatePerson={canCreatePerson}
            catalog={catalog}
            confirm={confirm}
            converting={converting}
            createPerson={createPerson}
            createLink={createLink}
            createMessage={createMessage}
            currentType={currentType}
            demo={demo}
            detailTab={detailTab}
            edit={edit}
            editSub={editSub}
            onMove={(key, offset) => {
              // The move saves the sheet's draft too, so «Cancelar» must not
              // roll the list back to the order from before it was opened.
              editBefore.current = null;
              void move(key, offset);
            }}
            pickerData={pickerData}
            preacher={preacher}
            teamPosts={teamPosts}
            slides={
              slidesShare && {
                ...slidesShare,
                savedKeys: lastSaved.blocks.map((b) => b.clientKey),
              }
            }
            requestDelete={requestDelete}
            selectBlock={selectBlock}
            setConverting={setConverting}
            setDetailTab={setDetailTab}
            setError={setError}
            setSnapshot={setSnapshot}
            snapshot={snapshot}
            unavailable={unavailable}
          />
        </EditorDetail>
        <AgendaDetails
          stack={details}
          onEdit={(key) => {
            selectBlock(key);
            editBefore.current = structuredClone(snapshot);
            returnToBlock.current = key;
            editStack.push(key);
          }}
        />
      </div>
      {mobile && demoNotice}
      {mobile && metadataPanel}
      {!demo && (
        <SheetDialog
          id="plantilla"
          title="Guardar como plantilla"
          dialogRef={templateSheet}
        >
          <form action={saveTemplate} className="field-grid">
            <RequiredLegend />
            <input type="hidden" name="meetingId" value={snapshot.meetingId} />
            <input type="hidden" name="version" value={snapshot.version} />
            <label className="field">
              <RequiredLabel>Nombre de la plantilla</RequiredLabel>
              <input
                name="name"
                defaultValue={snapshot.metadata.title}
                minLength={2}
                maxLength={120}
                required
              />
            </label>
            <SubmitButton
              disabled={busy || dirty}
              variant="outline"
              pendingText="Guardando…"
            >
              Guardar como plantilla
            </SubmitButton>
          </form>
        </SheetDialog>
      )}
      <DuplicateSheet
        dialogRef={duplicateSheet}
        title={snapshot.metadata.title}
        date={snapshot.metadata.date}
        startLocalTime={snapshot.metadata.startLocalTime}
        busy={busy}
        onDuplicate={duplicate}
      />
      {!demo && publicAgenda !== null && (publishedPublic ?? publicAgenda) && (
        <Link
          className="button button-ghost"
          href={`/reuniones/${snapshot.meetingId}`}
        >
          Ver agenda pública publicada
        </Link>
      )}
      {confirmDialog}
      {leaveDialog}
      {reasonDialog}
    </>
  );
}
