"use client";
import { diffBlocks } from "@/lib/editor/block-diff";
import { saveWithRecovery } from "@/lib/editor/recovery";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { appPath } from "@/lib/app-path";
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
import { Plus, Trash2, Copy, Ellipsis, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useReasonPrompt } from "@/components/ui/reason-dialog";
import { unavailableOn } from "@/lib/availability/model";
import { justifyUnavailable } from "@/app/(interno)/disponibilidad/actions";
import {
  saveMeeting,
  readEditorSnapshot,
  loadPublishPreview,
  loadPublishedBlocks,
  duplicateMeeting,
  quickCreatePerson,
} from "@/app/(interno)/cronograma/actions";
import {
  saveBlockTemplate,
  saveTemplate,
} from "@/app/(interno)/cronograma/catalogos/actions";
import {
  addGuest,
  safeUrl,
  emptyBlock,
  freeBlock,
  headerBlock,
  isFreeBlock,
  isHeaderBlock,
  HEADER_NAME,
  FREE_TIME_NAME,
  splitFullName,
  reorder,
  insertBlockAt,
  removeBlock,
  describeBlockContent,
  plannedTimes,
  snapshotSchema,
  defaultCopyOptions,
  DEFAULT_TIMEZONE,
  copyForPreview,
  validateFields,
  type Catalog,
  type CatalogItem,
  type EditorSnapshot,
  type EditorBlock,
  type CopyOptions,
} from "@/lib/editor/model";
import { optimisticSave } from "@/lib/editor/transaction";
import { QuickPersonForm, ResponsiblePicker } from "./responsible-picker";
import { CustomFields } from "./custom-fields";
import { SortableBlock } from "./sortable-block";
import { PartsEditor, PredefinedBlockMenu } from "./parts-editor";
import { predefinedBlock } from "@/lib/program/parts";
import { blockFromTemplate } from "@/lib/editor/templates";
import { EditorDetail } from "./editor-detail";
import { BlockPicker } from "./block-picker";
import { DeleteBlockDialog } from "./delete-block-dialog";
import { CatalogChoices as Choices } from "./catalog-choices";
import { AUTOSAVE_DELAY_MS, shouldAutosave } from "@/lib/editor/autosave";
import { describePublish } from "@/lib/editor/publish-preview";
import { useUnsavedChanges } from "./use-unsaved-changes";
import { ReviewPanel } from "./review-panel";
import { reviewAfterSave } from "@/lib/editor/review";
import type { MeetingReview } from "@/lib/editor/review";
import {
  blockPresentation,
  editorDetailSubtitle,
  editorHeadingSummary,
  publishAction,
  editorHintText,
  PUBLISH_BLOCKED_REASON,
} from "@/lib/editor/presentation";
import { useMobileLayout } from "@/components/use-mobile-layout";
import { useDetailStack } from "@/components/ui/detail-sheet";
import {
  AgendaDetails,
  type AgendaFrame,
} from "@/components/agenda/agenda-view";
import { editorAgenda } from "@/lib/agenda/model";
const copyLabels: Record<keyof CopyOptions, string> = {
  structure: "Estructura y duraciones",
  responsibles: "Responsables",
  songs: "Canciones",
  announcements: "Anuncios",
  notes: "Notas y mensaje",
  resources: "Recursos",
};
// Presentation only: every section stays mounted, the tab just hides the rest.
const DETAIL_TABS = [
  ["datos", "Datos"],
  ["personas", "Personas"],
  ["canciones", "Canciones"],
  ["mas", "Más"],
] as const;
type DetailTab = (typeof DETAIL_TABS)[number][0];
// dnd-kit modifier: keep only the vertical movement of the dragged card.
const lockVerticalAxis: Modifier = ({ transform }) => ({ ...transform, x: 0 });

export function MeetingEditor({
  initial,
  catalog: baseCatalog,
  demo = false,
  initialBlock,
  unavailability = [],
  canCreatePerson = demo,
  canPublish = true,
  initialReview = null,
  tabs,
}: {
  initial: EditorSnapshot;
  catalog: Catalog;
  demo?: boolean;
  initialBlock?: string;
  // «Crear persona» needs the directory create permission (`assign`).
  canCreatePerson?: boolean;
  // Drafting and publishing are separate permissions; the database enforces it.
  canPublish?: boolean;
  // Pending or returned review of the draft (S6); null when there is none.
  initialReview?: MeetingReview;
  tabs?: React.ReactNode;
  // Marked days of people the session can assign (dates only, no notes).
  unavailability?: { person_id: string; starts_on: string; ends_on: string }[];
}) {
  const mobile = useMobileLayout();
  // People created from the editor join the catalog without a reload.
  const [createdPeople, setCreatedPeople] = useState<CatalogItem[]>([]);
  // Index of the guest being turned into a directory person.
  const [converting, setConverting] = useState<number | null>(null);
  const catalog = useMemo(
    () => ({
      ...baseCatalog,
      people: [...baseCatalog.people, ...createdPeople],
    }),
    [baseCatalog, createdPeople],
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
  const [publishing, setPublishing] = useState(false);
  const [failDemo, setFailDemo] = useState(false);
  const [copyOptions, setCopyOptions] = useState(defaultCopyOptions);
  const [pickerOpen, setPickerOpen] = useState(false);
  // Position where the picker inserts (null = at the end).
  const [insertAt, setInsertAt] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>("datos");
  const [person, setPerson] = useState("");
  const [team, setTeam] = useState("");
  const [role, setRole] = useState("");
  const durationBefore = useRef<EditorSnapshot | null>(null);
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
  const dirty = JSON.stringify(snapshot) !== JSON.stringify(lastSaved);
  useUnsavedChanges(dirty || busy);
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
  function openEdit(key: string) {
    returnToBlock.current = key;
    selectBlock(key);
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
  function selectBlock(key: string) {
    setSelected(key);
    setDetailTab("datos");
    setPerson("");
    setTeam("");
    setRole("");
    setConverting(null);
  }
  // EDIT-5: a retry of the same person after a network failure reuses the same
  // requestId, so the server's idempotency prevents creating them twice.
  const createRequest = useRef<{ key: string; id: string } | null>(null);
  function createRequestId(firstName: string, lastName: string) {
    const key = `${firstName}\u0000${lastName}\u0000${team || ""}`;
    if (createRequest.current?.key !== key)
      createRequest.current = { key, id: crypto.randomUUID() };
    return createRequest.current.id;
  }
  // Directory add from the editor; the new person joins the catalog.
  async function createPerson(firstName: string, lastName: string) {
    const created = demo
      ? {
          ok: true as const,
          personId: crypto.randomUUID(),
          name: `${firstName} ${lastName}`,
        }
      : await quickCreatePerson({
          requestId: createRequestId(firstName, lastName),
          firstName,
          lastName,
          teamId: team || null,
        }).catch(() => ({
          ok: false as const,
          message:
            "No se pudo crear la persona. Revisá la conexión e intentá de nuevo.",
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
  function requestDelete(key: string) {
    const block = snapshot.blocks.find((b) => b.clientKey === key);
    if (!block) return;
    if (describeBlockContent(block).empty) removeWithUndo(key);
    else setDeleting(key);
  }
  const edit = (patch: Partial<EditorBlock>) => {
    setSnapshot((s) => ({
      ...s,
      blocks: s.blocks.map((b) =>
        b.clientKey === selected ? { ...b, ...patch } : b,
      ),
    }));
    setMessage("");
  };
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
      setError(validated.error.issues[0].message);
      setSaveFailed(true);
      return false;
    }
    pending.current = true;
    setBusy(true);
    setError("");
    setSaveFailed(false);
    setMessage("");
    // The save toast reflects the save in flight, never a previous success.
    if (!silent) toast.loading("Guardando…", { id: "editor-save" });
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
          send: () => saveMeeting(s, publish),
          read: () => readEditorSnapshot(s.meetingId),
          sent: s,
          publish,
        });
      },
      setSnapshot,
    );
    if (result.ok) {
      setLastSaved(result.snapshot);
      // Publishing the draft closes its pending review (the database clears it).
      if (publish) setReview(null);
      else setReview(reviewAfterSave);
      // Success is transient; errors stay inline next to the work. The silent
      // autosave only updates the status next to the title.
      if (!silent)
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
  });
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
  async function askPublish() {
    const current = snapshot;
    // Destinatarios y pendientes conocidos. Sin permiso para ver el resumen se
    // publica con el texto de siempre; cualquier otro fallo pide reintentar.
    let notice =
      "Los cambios reemplazan la agenda que ven los lectores. Podés seguir editando un nuevo borrador después.";
    // EDIT-13: both reads are independent, so they run together.
    const [preview, published] = demo
      ? [null, null]
      : await Promise.all([
          loadPublishPreview(current.meetingId),
          loadPublishedBlocks(current.meetingId),
        ]);
    if (preview) {
      if (preview.ok)
        notice = `${describePublish(preview.preview)} Podés seguir editando un nuevo borrador después.`;
      else if (preview.message !== "forbidden") {
        setError(preview.message);
        return;
      }
    }
    let body: React.ReactNode = undefined;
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
          body = (
            <table className="publish-diff">
              <caption>Qué cambia</caption>
              <thead>
                <tr>
                  <th>Bloque</th>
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
              title: "¿Publicar los cambios?",
              description: notice,
              body,
              confirmLabel: "Publicar cambios",
              cancelLabel: "Seguir editando",
            },
      )
    )
      void persist(current, current, true);
  }
  const secondaryActions = (
    <div className="secondary-content">
      {!demo && (
        <Link
          className="button button-ghost"
          href={`/cronograma/${snapshot.meetingId}/ver`}
        >
          Ver sin editar
        </Link>
      )}
      <a
        className="button button-ghost"
        href="#duplicar-reunion"
        onClick={(event) => {
          event.currentTarget.closest("details")?.removeAttribute("open");
          const target = document.getElementById("duplicar-reunion");
          if (target instanceof HTMLDetailsElement) target.open = true;
        }}
      >
        Opciones para duplicar
      </a>
      {!demo && (
        <form action={saveTemplate}>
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
          <Button disabled={busy || dirty} variant="outline">
            Guardar como plantilla
          </Button>
        </form>
      )}
    </div>
  );
  const demoNotice = demo && (
    <div className="notice editor-demo-notice">
      <strong>Demostración con datos ficticios</strong>
      <p>
        No está conectada a Supabase. No se guardan ni publican datos reales.
      </p>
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
        <span className="muted">Tocá para cambiar</span>
      </summary>
      <fieldset disabled={busy} className="field-grid">
        <label className="field">
          Título
          <input
            value={snapshot.metadata.title}
            maxLength={200}
            onChange={(e) =>
              setSnapshot((s) => ({
                ...s,
                metadata: { ...s.metadata, title: e.target.value },
              }))
            }
          />
        </label>
        <label className="field">
          Fecha
          <input
            type="date"
            value={snapshot.metadata.date}
            onChange={(e) =>
              setSnapshot((s) => ({
                ...s,
                metadata: { ...s.metadata, date: e.target.value },
              }))
            }
          />
        </label>
        <label className="field">
          Hora de inicio
          <input
            type="time"
            value={snapshot.metadata.startLocalTime}
            onChange={(e) =>
              setSnapshot((s) => ({
                ...s,
                metadata: { ...s.metadata, startLocalTime: e.target.value },
              }))
            }
          />
        </label>
        <label className="field">
          Zona horaria
          <select
            value={snapshot.metadata.timezone}
            onChange={(e) =>
              setSnapshot((s) => ({
                ...s,
                metadata: { ...s.metadata, timezone: e.target.value },
              }))
            }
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
                setSnapshot((s) => ({
                  ...s,
                  metadata: {
                    ...s.metadata,
                    [key as string]: e.target.value || null,
                  },
                }))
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
  return (
    <>
      {mobile ? (
        <>
          <div className="editor-mobile-heading">
            <h1>{snapshot.metadata.title}</h1>
            <div className="editor-mobile-state">
              <span className="editor-mobile-schedule">
                {headingSummary.schedule}
              </span>
              <span className="editor-draft-badge">
                {headingSummary.draftBadge}
              </span>
              <span className="editor-status-chip">
                {headingSummary.status}
              </span>
            </div>
            {headingSummary.publication && (
              <p className="editor-publication-note">
                {headingSummary.publication}
              </p>
            )}
            {publishNote}
            {reviewNode}
          </div>
          {tabs}
          {/* Fixed above the bottom navigation; first in DOM so focus order
              follows the visual priority of the primary actions. */}
          <section
            className="editor-actionbar"
            aria-label="Acciones del cronograma"
          >
            <details className="editor-secondary" data-menu>
              <summary aria-label="Más acciones">
                <Ellipsis size={20} aria-hidden="true" />
              </summary>
              {secondaryActions}
            </details>
            <Button disabled={busy} onClick={() => void persist(snapshot)}>
              Guardar ahora
            </Button>
            <Button
              disabled={publish.disabled}
              variant="outline"
              aria-describedby={
                snapshot.blocks.length ? undefined : "publish-reason"
              }
              onClick={() => void requestPublish()}
            >
              {demo ? "Simular publicación" : "Publicar"}
            </Button>
            {!snapshot.blocks.length && (
              <p id="publish-reason" className="editor-publish-reason">
                {PUBLISH_BLOCKED_REASON}
              </p>
            )}
          </section>
        </>
      ) : (
        <>
          {tabs}
          <div className="page-heading editor-heading">
            <div>
              <h1>{snapshot.metadata.title}</h1>
              <div className="editor-mobile-state">
                <span className="editor-draft-badge">
                  {headingSummary.draftBadge}
                </span>
                {headingSummary.publication && (
                  <span className="muted">{headingSummary.publication}</span>
                )}
              </div>
              {publishNote}
              {reviewNode}
            </div>
            <div className="editor-toolbar">
              <span
                className="editor-save-state"
                aria-live="polite"
                data-dirty={dirty || undefined}
              >
                {headingSummary.status}
              </span>
              <Button disabled={busy} onClick={() => void persist(snapshot)}>
                Guardar ahora
              </Button>
              <Button
                disabled={publish.disabled}
                variant="outline"
                onClick={() => void requestPublish()}
              >
                {demo ? "Simular publicación" : "Publicar"}
              </Button>
              <details className="editor-secondary" data-menu>
                <summary>Más acciones</summary>
                {secondaryActions}
              </details>
            </div>
          </div>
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
      {deleting &&
        (() => {
          const block = snapshot.blocks.find((b) => b.clientKey === deleting);
          if (!block) return null;
          return (
            <DeleteBlockDialog
              name={block.name}
              lines={describeBlockContent(block).lines}
              onCancel={() => setDeleting(null)}
              onConfirm={() => {
                setDeleting(null);
                removeWithUndo(block.clientKey);
              }}
            />
          );
        })()}
      {!mobile && demoNotice}
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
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
                onClick={() => {
                  setInsertAt(null);
                  setPickerOpen(true);
                }}
              >
                <Plus size={18} />
                Agregar actividad
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => addBlock(freeBlock())}
              >
                <Plus size={18} />
                Tiempo libre
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => addBlock(headerBlock())}
              >
                <Plus size={18} />
                Encabezado
              </Button>
              <PredefinedBlockMenu
                disabled={busy}
                onAdd={(key) => addBlock(predefinedBlock(key))}
                templates={catalog.blockTemplates}
                onAddTemplate={(templateId) => {
                  const template = catalog.blockTemplates?.find(
                    (t) => t.id === templateId,
                  );
                  if (template)
                    addBlock(blockFromTemplate(template.definition));
                }}
              />
            </div>
          </div>
          <p className="muted editor-hint">{editorHintText(mobile)}</p>
          <p className="visually-hidden" aria-live="polite" aria-atomic="true">
            {keyboardDrag
              ? `Moviendo ${snapshot.blocks.find((block) => block.clientKey === keyboardDrag.key)?.name}. Destino: posición ${keyboardDrag.target + 1} de ${snapshot.blocks.length}. Espacio confirma; Escape cancela.`
              : ""}
          </p>
          <DndContext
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
                        selectBlock(b.clientKey);
                        if (mobile) {
                          const block = editorAgenda(snapshot, catalog).find(
                            (item) => item.id === b.clientKey,
                          );
                          if (block) details.push({ kind: "block", block });
                        }
                      }}
                      onMove={(offset) => void move(b.clientKey, offset)}
                      onDuration={(seconds) =>
                        setSnapshot((s) => ({
                          ...s,
                          blocks: s.blocks.map((block) =>
                            block.clientKey === b.clientKey
                              ? { ...block, durationSeconds: seconds }
                              : block,
                          ),
                        }))
                      }
                      onFocusDuration={() => {
                        durationBefore.current = snapshot;
                      }}
                      onBlurDuration={() => {
                        if (
                          durationBefore.current &&
                          durationBefore.current.blocks.find(
                            (before) => before.clientKey === b.clientKey,
                          )?.durationSeconds !== b.durationSeconds
                        )
                          void persist(snapshot, durationBefore.current);
                        durationBefore.current = null;
                      }}
                    />
                    {index < snapshot.blocks.length - 1 && (
                      <li className="editor-insert-row">
                        <button
                          type="button"
                          disabled={busy}
                          aria-label={`Agregar actividad después de ${b.name}`}
                          onClick={() => {
                            setInsertAt(index + 1);
                            setPickerOpen(true);
                          }}
                        >
                          <Plus size={14} aria-hidden="true" /> Agregar aquí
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
          {!snapshot.blocks.length && (
            <p className="empty muted">
              Agregá la primera actividad del encuentro.
            </p>
          )}
          <Button
            type="button"
            disabled={busy}
            variant="outline"
            className="desktop-editor-control editor-add-block"
            onClick={() => {
              setInsertAt(null);
              setPickerOpen(true);
            }}
          >
            <Plus size={18} />
            Agregar actividad
          </Button>
          <div className="editor-add mobile-editor-add">
            <Button
              disabled={busy}
              variant="outline"
              onClick={() => {
                setInsertAt(null);
                setPickerOpen(true);
              }}
            >
              <Plus size={18} />
              Agregar actividad
            </Button>
            <Button
              disabled={busy}
              variant="outline"
              onClick={() => addBlock(freeBlock())}
            >
              <Plus size={18} />
              Tiempo libre
            </Button>
            <Button
              disabled={busy}
              variant="outline"
              onClick={() => addBlock(headerBlock())}
            >
              <Plus size={18} />
              Encabezado
            </Button>
          </div>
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
                  (b) => b.id === selected,
                );
                if (block) details.push({ kind: "block", block });
              });
            }
          }}
        >
          <section className="panel block-detail" data-active-tab={detailTab}>
            {active ? (
              <>
                <div className="section-title">
                  <h2>Detalle de actividad</h2>
                  <details className="block-menu" data-menu>
                    <summary aria-label="Más acciones de actividad">⋯</summary>
                    <div className="block-menu-panel">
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
                          disabled={busy}
                          variant="ghost"
                          onClick={async () => {
                            const result = await saveBlockTemplate({
                              name: active.name,
                              block: active,
                            });
                            toast(result.message);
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
                        Borrar
                      </Button>
                    </div>
                  </details>
                </div>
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
                    <label className="field">
                      {activeHeader
                        ? "Nombre del encabezado"
                        : activeFree
                          ? "Nombre (opcional)"
                          : "Nombre de la actividad"}
                      <input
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
                    {activeFree && (
                      <label>
                        <input
                          type="checkbox"
                          checked={active.visibility === "public"}
                          onChange={(e) =>
                            edit({
                              visibility: e.target.checked
                                ? "public"
                                : "internal",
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
                            onChange={(e) =>
                              edit({ teamId: e.target.value || null })
                            }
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
                                visibility: e.target.value as
                                  "public" | "internal",
                              })
                            }
                          >
                            <option value="public">
                              Actividad visible en agenda pública
                            </option>
                            <option value="internal">
                              Solo agenda interna
                            </option>
                          </select>
                        </label>
                        <label className="field">
                          Notas privadas
                          <textarea
                            rows={4}
                            aria-label="Notas privadas"
                            maxLength={12000}
                            value={active.notes}
                            onChange={(e) => edit({ notes: e.target.value })}
                          />
                        </label>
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
                          La ve quien opera el modo en vivo cuando esta
                          actividad es la que sigue. Máximo 140 caracteres.
                        </p>
                      </>
                    )}
                  </fieldset>
                </div>
                {!activeLean && (
                  <>
                    <div
                      data-detail-tab="personas"
                      hidden={detailTab !== "personas"}
                    >
                      <details
                        className="editor-choices"
                        data-detail-section="team"
                        open
                      >
                        <summary>
                          Responsables (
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
                                );
                                if (!created) return;
                                edit({
                                  guests: active.guests.filter(
                                    (_, i) => i !== index,
                                  ),
                                  responsibles: [
                                    ...active.responsibles,
                                    {
                                      assignmentId: null,
                                      personId: created.personId,
                                      teamId: team || null,
                                      roleId:
                                        catalog.roles.find(
                                          (r) => r.name === g.role,
                                        )?.id ?? null,
                                    },
                                  ],
                                });
                                setConverting(null);
                                toast(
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
                                  <span className="guest-tag">Invitado</span> ·
                                  Solo esta actividad, sin confirmación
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
                        {active.responsibles.map((r, index) => (
                          <div
                            className="selection-row"
                            key={r.assignmentId || `${r.personId}-${index}`}
                          >
                            <span>
                              {catalog.people.find((p) => p.id === r.personId)
                                ?.name || "Persona no disponible"}
                              <small>
                                {catalog.roles.find(
                                  (role) => role.id === r.roleId,
                                )?.name || "Responsable"}{" "}
                                ·{" "}
                                {r.assignmentId
                                  ? "Asignación existente"
                                  : "Confirmación pendiente al guardar"}
                              </small>
                            </span>
                            <button
                              type="button"
                              className="icon-button"
                              disabled={busy}
                              aria-label="Quitar responsable"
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
                        ))}
                        <div className="field-grid">
                          <label className="field">
                            Equipo del responsable
                            <select
                              value={team}
                              onChange={(e) => {
                                setTeam(e.target.value);
                                setRole("");
                              }}
                              disabled={busy}
                            >
                              <option value="">Sin equipo</option>
                              {catalog.teams.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.name}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="field">
                            Rol
                            <select
                              value={role}
                              onChange={(e) => setRole(e.target.value)}
                              disabled={busy}
                            >
                              <option value="">Sin rol</option>
                              {catalog.roles
                                .filter((r) => !r.teamId || r.teamId === team)
                                .map((r) => (
                                  <option key={r.id} value={r.id}>
                                    {r.name}
                                  </option>
                                ))}
                            </select>
                          </label>
                        </div>
                        <ResponsiblePicker
                          key={active.clientKey}
                          people={catalog.people}
                          unavailable={unavailable}
                          selected={person}
                          canCreatePerson={canCreatePerson}
                          disabled={busy}
                          onSelect={setPerson}
                          onGuest={(name) => {
                            const added = addGuest(
                              active.guests,
                              name,
                              catalog.roles.find((r) => r.id === role)?.name ??
                                "",
                            );
                            if (added.ok) edit({ guests: added.guests });
                            else
                              toast(
                                added.reason === "full"
                                  ? "Una actividad admite hasta 20 invitados."
                                  : "Ese invitado ya está en la actividad.",
                              );
                          }}
                          onCreatePerson={async (firstName, lastName) => {
                            const created = await createPerson(
                              firstName,
                              lastName,
                            );
                            if (!created) return false;
                            setPerson(created.personId);
                            toast(
                              `${created.name} quedó en el directorio. Tocá «Agregar responsable» para sumarla.`,
                            );
                            return true;
                          }}
                        />
                        <Button
                          variant="outline"
                          disabled={busy || !person}
                          onClick={async () => {
                            if (unavailable.has(person)) {
                              const name =
                                catalog.people.find((p) => p.id === person)
                                  ?.name ?? "Esta persona";
                              const reason = await askReason({
                                title: `${name} marcó que no está disponible ese día`,
                                description:
                                  "Podés agregarla igual: el motivo queda registrado para planificación.",
                                confirmLabel: "Agregar con motivo",
                                cancelLabel: "Elegir a otra persona",
                              });
                              if (!reason) return;
                              const justified = await justifyUnavailable(
                                snapshot.meetingId,
                                person,
                                reason,
                              );
                              if (!justified.ok) {
                                setError(justified.message);
                                return;
                              }
                            }
                            edit({
                              responsibles: [
                                ...active.responsibles,
                                {
                                  assignmentId: null,
                                  personId: person,
                                  teamId: team || null,
                                  roleId: role || null,
                                },
                              ],
                            });
                            setPerson("");
                          }}
                        >
                          Agregar responsable
                        </Button>
                      </details>
                    </div>
                    <div
                      data-detail-tab="canciones"
                      hidden={detailTab !== "canciones"}
                    >
                      <Choices
                        key={`${active.clientKey}-songs`}
                        label="Canciones en orden"
                        section="songs"
                        suggested
                        items={catalog.songs}
                        value={active.songIds}
                        disabled={busy}
                        onChange={(songIds) => edit({ songIds })}
                      />
                      {active.songIds.length > 0 && (
                        <fieldset
                          className="editor-fields song-keys"
                          disabled={busy}
                        >
                          <legend>Tono de cada canción (opcional)</legend>
                          {active.songIds.map((songId) => {
                            const song = catalog.songs.find(
                              (s) => s.id === songId,
                            );
                            return (
                              <label className="field" key={songId}>
                                {`Tono de ${song?.name ?? "la canción"}`}
                                <input
                                  maxLength={12}
                                  placeholder="Re, Sol#m…"
                                  value={active.songKeys?.[songId] ?? ""}
                                  onChange={(e) =>
                                    edit({
                                      songKeys: {
                                        ...active.songKeys,
                                        [songId]: e.target.value,
                                      },
                                    })
                                  }
                                />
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
                          blockPresentation(currentType?.name ?? active.name)
                            .kind === "announcement"
                        }
                        items={catalog.announcements}
                        value={active.announcementIds}
                        disabled={busy}
                        onChange={(announcementIds) =>
                          edit({ announcementIds })
                        }
                      />
                      <Choices
                        key={`${active.clientKey}-messages`}
                        label="Mensaje"
                        section="messages"
                        suggested={
                          blockPresentation(currentType?.name ?? active.name)
                            .kind === "message"
                        }
                        items={catalog.messages}
                        value={active.messageIds}
                        disabled={busy}
                        onChange={(messageIds) => edit({ messageIds })}
                      />
                      <Choices
                        key={`${active.clientKey}-resources`}
                        label="Recursos y enlaces"
                        section="resources"
                        items={catalog.resources}
                        value={active.resourceIds}
                        disabled={busy}
                        onChange={(resourceIds) => edit({ resourceIds })}
                      />
                      {active.resourceIds.map((id) => {
                        const resource = catalog.resources.find(
                          (r) => r.id === id,
                        );
                        const href =
                          resource && resource.storagePath
                            ? appPath(`/recursos/${resource.id}`)
                            : resource?.url &&
                                safeUrl.safeParse(resource.url).success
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
                      <details className="editor-choices">
                        <summary>
                          Actividades paralelas ({active.subactivities.length})
                        </summary>
                        {active.subactivities.map((s, i) => (
                          <fieldset
                            className="editor-fields parallel-activity"
                            disabled={busy}
                            key={s.clientKey}
                          >
                            <label className="field">
                              Nombre de la actividad paralela
                              <input
                                value={s.title}
                                onChange={(e) =>
                                  edit({
                                    subactivities: active.subactivities.map(
                                      (v, j) =>
                                        j === i
                                          ? { ...v, title: e.target.value }
                                          : v,
                                    ),
                                  })
                                }
                              />
                            </label>
                            <div className="field-grid">
                              <label className="field">
                                Comienza a los (segundos)
                                <input
                                  type="number"
                                  min={0}
                                  value={s.offsetSeconds}
                                  onChange={(e) =>
                                    edit({
                                      subactivities: active.subactivities.map(
                                        (v, j) =>
                                          j === i
                                            ? {
                                                ...v,
                                                offsetSeconds: Number(
                                                  e.target.value,
                                                ),
                                              }
                                            : v,
                                      ),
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
                                    edit({
                                      subactivities: active.subactivities.map(
                                        (v, j) =>
                                          j === i
                                            ? {
                                                ...v,
                                                durationSeconds: Number(
                                                  e.target.value,
                                                ),
                                              }
                                            : v,
                                      ),
                                    })
                                  }
                                />
                              </label>
                            </div>
                            <label className="field">
                              Equipo de la actividad paralela
                              <select
                                value={s.teamId ?? ""}
                                onChange={(e) =>
                                  edit({
                                    subactivities: active.subactivities.map(
                                      (v, j) =>
                                        j === i
                                          ? {
                                              ...v,
                                              teamId: e.target.value || null,
                                            }
                                          : v,
                                    ),
                                  })
                                }
                              >
                                <option value="">
                                  Heredar equipo principal
                                </option>
                                {catalog.teams.map((t) => (
                                  <option key={t.id} value={t.id}>
                                    {t.name}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="field">
                              Responsable de la actividad paralela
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
                              Notas de la actividad paralela
                              <textarea
                                value={s.notes}
                                rows={2}
                                onChange={(e) =>
                                  edit({
                                    subactivities: active.subactivities.map(
                                      (v, j) =>
                                        j === i
                                          ? { ...v, notes: e.target.value }
                                          : v,
                                    ),
                                  })
                                }
                              />
                            </label>
                            <CustomFields
                              schema={s.fieldSchema}
                              values={s.customFields}
                              disabled={busy}
                              onSchema={(fieldSchema) =>
                                editSub(i, { fieldSchema })
                              }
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
                              Quitar actividad paralela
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
                                  title: "Nueva actividad paralela",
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
                          Agregar actividad paralela
                        </Button>
                        <p className="muted">
                          Las paralelas no desplazan el cronograma principal.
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
                                Hay una versión nueva de este tipo. Esta
                                instancia conserva su definición hasta que
                                decidas actualizarla.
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
                                        const field =
                                          currentType.fieldSchema.find(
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
      <details className="panel duplicate-panel" id="duplicar-reunion">
        <summary>Duplicar reunión</summary>
        <p className="muted">
          Elegí qué copiar. Todas las confirmaciones de la copia vuelven a
          Pendiente.
        </p>
        <fieldset disabled={busy} className="copy-options">
          {(Object.keys(copyLabels) as (keyof CopyOptions)[]).map((key) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={copyOptions[key]}
                onChange={(e) =>
                  setCopyOptions((s) => ({ ...s, [key]: e.target.checked }))
                }
              />
              {copyLabels[key]}
            </label>
          ))}
        </fieldset>
        <Button
          disabled={busy}
          variant="outline"
          onClick={async () => {
            if (pending.current) return;
            pending.current = true;
            setBusy(true);
            setError("");
            try {
              if (demo) {
                const next = copyForPreview(snapshot, copyOptions);
                setSnapshot(next);
                setLastSaved(next);
                setSelected(next.blocks[0]?.clientKey ?? "");
                setMessage("Copia ficticia creada; confirmaciones pendientes.");
              } else {
                if (dirty)
                  throw new Error("Guardá el borrador antes de duplicarlo.");
                const copied = await duplicateMeeting(
                  snapshot.meetingId,
                  {
                    ...snapshot.metadata,
                    title: snapshot.metadata.title + " (copia)",
                  },
                  copyOptions,
                );
                if (!copied.ok) throw new Error(copied.message);
                router.push(`/cronograma/${copied.snapshot.meetingId}`);
              }
            } catch (err) {
              setError(
                err instanceof Error ? err.message : "No se pudo duplicar.",
              );
            } finally {
              pending.current = false;
              setBusy(false);
            }
          }}
        >
          {demo ? "Simular duplicación" : "Duplicar como borrador"}
        </Button>
      </details>
      {!demo && snapshot.publishedRevisionId && (
        <Link
          className="button button-ghost"
          href={`/reuniones/${snapshot.meetingId}`}
        >
          Ver agenda pública publicada
        </Link>
      )}
      {confirmDialog}
      {reasonDialog}
    </>
  );
}
