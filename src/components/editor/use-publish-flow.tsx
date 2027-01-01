"use client";
import { useState } from "react";
import { toast } from "sonner";
import type { useConfirm } from "@/components/ui/confirm-dialog";
import {
  loadPublishCheck,
  savePublicAgendaTemplate,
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
import { plannedTimes, type EditorSnapshot } from "@/lib/editor/model";
import {
  rememberedTemplate,
  startingChoice,
  withAgendaChoice,
} from "@/lib/editor/public-agenda";
import { PublicAgendaStep, type AgendaAnswer } from "./public-agenda-step";

/** «Publicar»: what it says before, the question and the publication itself. */
export function usePublishFlow({
  snapshot,
  demo,
  hasAgenda,
  coveredByWorship,
  confirm,
  persist,
  setError,
}: {
  snapshot: EditorSnapshot;
  demo: boolean;
  /** A main meeting: rehearsals and parallel programs have no public agenda. */
  hasAgenda: boolean;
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
      facts: ["Los cambios reemplazan el programa que ven los lectores."],
    };
    // EDIT-13: both reads travel in one call and run together there.
    // Without a connection the call rejects instead of answering.
    const reads = demo
      ? { preview: null, published: null, template: null }
      : await loadPublishCheck(current.meetingId).catch(
          () => "unreachable" as const,
        );
    if (reads === "unreachable") {
      if (await confirm(connectionRetry)) await askPublish();
      return;
    }
    const { preview, published, template } = reads;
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
    const saved = template?.ok ? template.template : null;
    const agenda: { answer: AgendaAnswer } | null =
      hasAgenda && template
        ? {
            answer: {
              choice: startingChoice(
                current.blocks,
                current.metadata.publicLines ?? [],
                // Unread, it counts as one that knows nothing: all hidden.
                template.ok ? saved : { on: true, items: [], lines: [] },
                firstPublish
                  ? null
                  : new Set(
                      published?.ok
                        ? published.blocks.map((b) => b.clientKey)
                        : [],
                    ),
              ),
              remember: false,
            },
          }
        : null;
    const times = plannedTimes(current.metadata, current.blocks);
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
              body: agenda ? (
                <>
                  <PublicAgendaStep
                    initial={agenda.answer.choice}
                    start={current.metadata.startLocalTime}
                    times={Object.fromEntries(
                      current.blocks.map((b, i) => [
                        b.clientKey,
                        times[i].label,
                      ]),
                    )}
                    hasTemplate={!!saved}
                    unreadTemplate={!template?.ok}
                    onChange={(answer) => {
                      agenda.answer = answer;
                    }}
                  />
                  {changesTable}
                </>
              ) : (
                changesTable
              ),
              confirmLabel:
                notice.confirmLabel ??
                publishConfirmLabel(notice.review.length),
              cancelLabel: "Seguir editando",
            },
      )
    )
      void publishWith(current, agenda?.answer ?? null, saved);
  }
  async function publishWith(
    current: EditorSnapshot,
    answer: AgendaAnswer | null,
    saved: Parameters<typeof rememberedTemplate>[0],
  ) {
    const done = await persist(
      answer ? withAgendaChoice(current, answer.choice) : current,
      current,
      true,
    );
    if (!done || !answer?.remember) return;
    // The meeting is out either way: only the template may need another try.
    const kept = await savePublicAgendaTemplate(
      rememberedTemplate(saved, answer.choice),
    ).catch(() => ({ ok: false }));
    if (!kept.ok)
      toast.error(
        "La reunión se publicó, pero no se guardó la plantilla de la agenda.",
      );
  }
  return { publishing, requestPublish };
}
