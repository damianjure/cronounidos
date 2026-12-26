"use client";
import { useState } from "react";
import type { useConfirm } from "@/components/ui/confirm-dialog";
import {
  loadPublishPreview,
  loadPublishedBlocks,
} from "@/app/(interno)/cronograma/actions";
import { blocksToComplete } from "@/lib/editor/completion";
import { diffBlocks } from "@/lib/editor/block-diff";
import {
  comparisonRetry,
  connectionRetry,
  describePublish,
  publishConfirmLabel,
  publishTitle,
  withoutResponsibleLine,
} from "@/lib/editor/publish-preview";
import type { EditorSnapshot } from "@/lib/editor/model";

/** «Publicar»: what it says before, the question and the publication itself. */
export function usePublishFlow({
  snapshot,
  demo,
  coveredByWorship,
  confirm,
  persist,
  setError,
}: {
  snapshot: EditorSnapshot;
  demo: boolean;
  coveredByWorship: (block: { blockTypeId: string | null }) => boolean;
  confirm: ReturnType<typeof useConfirm>[1];
  persist: (
    next: EditorSnapshot,
    before?: EditorSnapshot,
    publish?: boolean,
  ) => Promise<boolean>;
  setError: (message: string) => void;
}) {
  const [publishing, setPublishing] = useState(false);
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
    // Without a connection both calls reject instead of answering.
    const reads = demo
      ? ([null, null] as const)
      : await Promise.all([
          loadPublishPreview(current.meetingId),
          loadPublishedBlocks(current.meetingId),
        ]).catch(() => "unreachable" as const);
    if (reads === "unreachable") {
      if (await confirm(connectionRetry)) await askPublish();
      return;
    }
    const [preview, published] = reads;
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
      if (await confirm(retry)) await askPublish();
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
  return { publishing, requestPublish };
}
