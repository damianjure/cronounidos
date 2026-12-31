"use client";
import { useEffect, useId, useRef, useState } from "react";
import type * as React from "react";
import { createPortal, useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { useBackDismiss } from "@/components/ui/use-back-dismiss";
import { leave } from "@/lib/motion";

export type AnswerStatus = "confirmed" | "unavailable" | "unsure";

/** The modal's question; `who` is set when answering for somebody else. */
export function answerQuestion(status: AnswerStatus, who?: string) {
  if (status === "unsure") return "¿Confirmás que todavía no sabés?";
  if (status === "confirmed")
    return who ? `¿Confirmás que ${who} va?` : "¿Confirmás que vas?";
  return who ? `¿Confirmás que ${who} no puede?` : "¿Confirmás que no podés?";
}

export const OFFLINE_ANSWER_MESSAGE =
  "Sin conexión. Tu respuesta no se guardó. Reintentá.";

/**
 * Closes the dialog's history entry, then submits. Offline, nothing is
 * submitted: a server action sent without a connection fails into the error
 * boundary and replaces the whole page. A failure while retiring must not
 * reach the error boundary either: both return the message to show.
 */
export async function sendAnswer(
  retire: () => Promise<unknown>,
  submit: () => void,
  online: () => boolean = () =>
    typeof navigator === "undefined" || navigator.onLine !== false,
): Promise<string | null> {
  try {
    await retire();
    if (!online()) return OFFLINE_ANSWER_MESSAGE;
    submit();
    return null;
  } catch {
    return OFFLINE_ANSWER_MESSAGE;
  }
}

/**
 * An answer inside a form: the visible button only opens a modal, so a stray
 * tap never answers. The modal's button submits the form with `name=value`.
 */
export function AskButton({
  name,
  value,
  question,
  detail,
  confirmLabel = "Sí, confirmo",
  blocked,
  variant,
  describedBy,
  children,
}: {
  name: string;
  value: string;
  question: string;
  /** Under the question: what the answer changes. */
  detail?: React.ReactNode;
  confirmLabel?: string;
  /** Why it cannot be sent yet: said on confirming, nothing is submitted. */
  blocked?: string;
  variant?: React.ComponentProps<typeof Button>["variant"];
  describedBy?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);
  const submitter = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { pending, data } = useFormStatus();
  const sending = pending && data?.get(name) === value;
  // It is unmounted when closed: its exit is drawn before that.
  const close = () => {
    leave(dialog.current);
    setOpen(false);
  };
  const { retire } = useBackDismiss(open, close);

  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
  }, [open]);

  async function answer() {
    const message = await sendAnswer(retire, () => {
      close();
      submitter.current?.form?.requestSubmit(submitter.current);
    });
    if (message) {
      close();
      setFailure(message);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant={variant}
        disabled={pending}
        aria-busy={sending || undefined}
        aria-describedby={describedBy}
        aria-haspopup="dialog"
        onClick={() => {
          setFailure(null);
          setRefused(false);
          setOpen(true);
        }}
      >
        {sending ? "Guardando…" : children}
      </Button>
      {failure && (
        <p role="alert" className="form-message error">
          {failure}
        </p>
      )}
      <button
        type="submit"
        className="answer-submit"
        ref={submitter}
        name={name}
        value={value}
        tabIndex={-1}
        aria-hidden="true"
      />
      {/* Out of the card, so the card's own button colours do not reach it. */}
      {open &&
        createPortal(
          <dialog
            ref={dialog}
            className="confirm-dialog answer-dialog"
            aria-labelledby={titleId}
            onCancel={(event) => {
              event.preventDefault();
              close();
            }}
            onClick={(event) => {
              // A tap outside the box; the second half of a double tap and
              // keyboard clicks (detail 0) do not count.
              if (event.detail !== 1) return;
              const box = event.currentTarget.getBoundingClientRect();
              if (
                event.clientX < box.left ||
                event.clientX > box.right ||
                event.clientY < box.top ||
                event.clientY > box.bottom
              )
                close();
            }}
          >
            <div className="answer-dialog-head">
              <h2 id={titleId}>{question}</h2>
            </div>
            {detail && <div className="answer-dialog-detail">{detail}</div>}
            {refused && blocked && (
              <p role="alert" className="form-message error">
                {blocked}
              </p>
            )}
            <Button
              type="button"
              onClick={(event) => {
                // A double tap on the card must not answer by itself.
                if (event.detail > 1) return;
                if (blocked) return setRefused(true);
                void answer();
              }}
            >
              {confirmLabel}
            </Button>
            <Button type="button" variant="outline" onClick={() => close()}>
              Cancelar
            </Button>
          </dialog>,
          document.body,
        )}
    </>
  );
}

/** «Confirmar», «No puedo» and «Aún no lo sé» on a turn. */
export function AnswerButton({
  status,
  who,
  ...rest
}: {
  status: AnswerStatus;
  who?: string;
  /** Required so no caller forgets to say what is being answered. */
  detail: React.ReactNode;
} & Pick<
  React.ComponentProps<typeof AskButton>,
  "variant" | "describedBy" | "children"
>) {
  return (
    <AskButton
      name="status"
      value={status}
      question={answerQuestion(status, who)}
      {...rest}
    />
  );
}
