"use client";
import { useEffect, useId, useRef, useState } from "react";
import type * as React from "react";
import { createPortal, useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { useBackDismiss } from "@/components/ui/use-back-dismiss";

export type AnswerStatus = "confirmed" | "unavailable";

/** The modal's question; `who` is set when answering for somebody else. */
export function answerQuestion(status: AnswerStatus, who?: string) {
  if (status === "confirmed")
    return who ? `¿Confirmás que ${who} va?` : "¿Confirmás que vas?";
  return who ? `¿Confirmás que ${who} no puede?` : "¿Confirmás que no podés?";
}

/**
 * «Confirmar» and «No puedo» inside a form: the visible button only opens a
 * modal, so a stray tap never answers. The modal's button submits the form.
 */
export function AnswerButton({
  status,
  who,
  variant,
  describedBy,
  children,
}: {
  status: AnswerStatus;
  who?: string;
  variant?: React.ComponentProps<typeof Button>["variant"];
  describedBy?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const submitter = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { pending, data } = useFormStatus();
  const sending = pending && data?.get("status") === status;
  const { retire } = useBackDismiss(open, () => setOpen(false));

  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
  }, [open]);

  async function answer() {
    await retire();
    setOpen(false);
    submitter.current?.form?.requestSubmit(submitter.current);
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
        onClick={() => setOpen(true)}
      >
        {sending ? "Guardando…" : children}
      </Button>
      <button
        type="submit"
        className="answer-submit"
        ref={submitter}
        name="status"
        value={status}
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
              setOpen(false);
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
                setOpen(false);
            }}
          >
            <div className="answer-dialog-head">
              <h2 id={titleId}>{answerQuestion(status, who)}</h2>
              <button
                type="button"
                className="answer-close"
                aria-label="Cerrar"
                onClick={() => setOpen(false)}
              >
                <span aria-hidden="true">✕</span>
              </button>
            </div>
            <Button
              type="button"
              onClick={(event) => {
                // A double tap on the card must not answer by itself.
                if (event.detail > 1) return;
                void answer();
              }}
            >
              Sí, confirmo
            </Button>
          </dialog>,
          document.body,
        )}
    </>
  );
}
