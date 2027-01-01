"use client";
import { noteSaved } from "@/lib/remembered-screens";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  saveMeeting,
  readEditorSnapshot,
  loadPublishNotified,
} from "@/app/(interno)/cronograma/actions";
import { trackSaveOutcome } from "@/lib/editor/save-outcome";
import { saveWithRecovery } from "@/lib/editor/recovery";
import {
  reorder,
  isHeaderBlock,
  snapshotSchema,
  VERSION_CONFLICT_MESSAGE,
  type EditorSnapshot,
} from "@/lib/editor/model";
import { optimisticSave } from "@/lib/editor/transaction";
import { AUTOSAVE_DELAY_MS, shouldAutosave } from "@/lib/editor/autosave";
import { reviewAfterSave, type MeetingReview } from "@/lib/editor/review";
import type { PublishNotified } from "@/lib/editor/publish-preview";

/**
 * The optimistic save queue of the editor: what the server has, the save in
 * flight, its failure and rollback, and the moves asked meanwhile.
 */
export function useEditorPersistence({
  initial,
  initialReview,
  snapshot,
  setSnapshot,
  demo,
  practice,
}: {
  initial: EditorSnapshot;
  initialReview: MeetingReview;
  snapshot: EditorSnapshot;
  setSnapshot: Dispatch<SetStateAction<EditorSnapshot>>;
  demo: boolean;
  practice?: { onPublished: (snapshot: EditorSnapshot) => void };
}) {
  const router = useRouter();
  // A publish in this visit replaces what the server answered on load.
  const [publishedPublic, setPublishedPublic] = useState<boolean | null>(null);
  const [review, setReview] = useState<MeetingReview>(initialReview);
  const [busy, setBusy] = useState(false);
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
  // A draft refused before leaving the screen, with the failure it covered.
  const rejected = useRef<{
    message: string;
    previous: {
      saveFailed: boolean;
      error: string;
      unconfirmed: boolean;
      conflict: boolean;
    };
  } | null>(null);
  const [justPublished, setJustPublished] = useState(false);
  const [notified, setNotified] = useState<PublishNotified | null>(null);
  const [failDemo, setFailDemo] = useState(false);
  const [lastSaved, setLastSaved] = useState(initial);
  // EDIT-12: los arrastres (onDragOver) re-renderizan el componente; sin useMemo
  // cada render serializaba los dos snapshots. Ahora solo cuando cambia uno.
  const dirty = useMemo(
    () => JSON.stringify(snapshot) !== JSON.stringify(lastSaved),
    [snapshot, lastSaved],
  );
  async function persist(
    next: EditorSnapshot,
    before = snapshot,
    publish = false,
    undo?: () => void,
    silent = false,
  ): Promise<boolean> {
    if (pending.current) return false;
    const covered = rejected.current?.previous ?? {
      saveFailed,
      error,
      unconfirmed,
      conflict,
    };
    rejected.current = null;
    const validated = snapshotSchema.safeParse(next);
    if (!validated.success) {
      // No success notice may stay next to the error.
      toast.dismiss("editor-save");
      setMessage("");
      const reason = validated.error.issues[0].message;
      rejected.current = { message: reason, previous: covered };
      setError(reason);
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
      if (!demo) noteSaved();
      // Publishing the draft closes its pending review (the database clears it).
      setJustPublished(publish && !demo);
      if (publish && !demo) {
        setNotified(null);
        void loadPublishNotified(result.snapshot.meetingId)
          .then(setNotified)
          .catch(() => {});
        // A new date asks everybody again: what the server drew around the
        // editor (the coverage line) is read again. The draft on screen and
        // «Cambios publicados» are client state and stay.
        router.refresh();
      }
      if (publish) practice?.onPublished(result.snapshot);
      if (publish) {
        setReview(null);
        setPublishedPublic(
          !!result.snapshot.metadata.publicLines?.length ||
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
              : "Borrador guardado. Lo publicado no cambió.",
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
  /**
   * The sheet closed without saving and `restored` is what is on screen: the
   * notice of a rejected draft goes, unless that is still not valid. Failures
   * that reached the server are never touched.
   */
  function dropRejected(restored: EditorSnapshot) {
    const refused = rejected.current;
    if (!refused) return;
    const { message, previous } = refused;
    const still = snapshotSchema.safeParse(restored);
    if (!still.success && !previous.saveFailed) {
      const reason = still.error.issues[0].message;
      rejected.current = { message: reason, previous };
      // An error set since then is somebody else's: leave it.
      setError((current) => (current === message ? reason : current));
      return;
    }
    rejected.current = null;
    setError((current) => (current === message ? previous.error : current));
    setSaveFailed(previous.saveFailed);
    setUnconfirmed(previous.unconfirmed);
    setConflict(previous.conflict);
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
  // Toast actions run after later renders: read the current handlers.
  const latest = useRef({ requestMove });
  // Siempre guarda el estado más reciente, no el de cuando se armó el temporizador.
  autosave.current = () => persist(snapshot, snapshot, false, undefined, true);
  useEffect(() => {
    latest.current = { requestMove };
  });
  return {
    lastSaved,
    setLastSaved,
    dirty,
    busy,
    setBusy,
    pending,
    autosave,
    message,
    setMessage,
    error,
    setError,
    saveFailed,
    unconfirmed,
    conflict,
    justPublished,
    notified,
    publishedPublic,
    review,
    setReview,
    failDemo,
    setFailDemo,
    persist,
    dropRejected,
    requestMove,
    move,
  };
}

// V2 · etapa 7: guardado silencioso tras una pausa. Un guardado fallido frena
// el reintento hasta que la persona guarde a mano. No corre mientras la hoja
// «Editar actividad» está abierta (EDIT-2: «Cancelar» tiene que poder volver
// atrás) ni mientras el diálogo de publicación espera (EDIT-1: la versión
// que se publica no puede quedar vieja).
export function useSilentAutosave(
  autosave: RefObject<() => Promise<boolean>>,
  {
    snapshot,
    dirty,
    busy,
    suspended,
    saveFailed,
    demo,
  }: {
    snapshot: EditorSnapshot;
    dirty: boolean;
    busy: boolean;
    suspended: boolean;
    saveFailed: boolean;
    demo: boolean;
  },
) {
  useEffect(() => {
    if (!shouldAutosave({ dirty, busy: busy || suspended, saveFailed, demo }))
      return;
    const timer = setTimeout(() => void autosave.current(), AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [autosave, snapshot, dirty, busy, suspended, saveFailed, demo]);
}
