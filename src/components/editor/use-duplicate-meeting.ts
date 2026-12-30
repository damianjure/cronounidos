"use client";
import { noteSaved } from "@/lib/remembered-screens";
import {
  useRef,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
import { useRouter } from "next/navigation";
import { duplicateMeeting } from "@/app/(interno)/cronograma/actions";
import {
  copyForPreview,
  type CopyOptions,
  type EditorSnapshot,
} from "@/lib/editor/model";

/** «Duplicar reunión», from the editor. */
export function useDuplicateMeeting({
  snapshot,
  setSnapshot,
  setLastSaved,
  setSelected,
  dirty,
  demo,
  pendingRef,
  setBusy,
  setError,
  setMessage,
}: {
  snapshot: EditorSnapshot;
  setSnapshot: Dispatch<SetStateAction<EditorSnapshot>>;
  setLastSaved: (saved: EditorSnapshot) => void;
  setSelected: (key: string) => void;
  dirty: boolean;
  demo: boolean;
  /** The save in flight, shared with the save queue. */
  pendingRef: RefObject<boolean>;
  setBusy: (busy: boolean) => void;
  setError: (message: string) => void;
  setMessage: (message: string) => void;
}) {
  const router = useRouter();
  // One id per copy: asking again for the same one after a lost answer opens
  // the copy already made. A finished copy forgets it.
  const copyRequest = useRef<{ key: string; id: string } | null>(null);
  /** Returns why it failed, for the sheet to say it; null when copied. */
  return async function duplicate(copy: {
    title: string;
    date: string;
    startLocalTime: string;
    options: CopyOptions;
  }) {
    if (pendingRef.current) return "Esperá a que termine de guardar.";
    const change = {
      title: copy.title,
      date: copy.date,
      startLocalTime: copy.startLocalTime,
    };
    pendingRef.current = true;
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
      noteSaved();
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
      pendingRef.current = false;
      setBusy(false);
    }
  };
}
