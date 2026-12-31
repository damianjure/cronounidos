"use client";

import { unstable_rethrow } from "next/navigation";
import { KeepForm } from "@/components/keep-form";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/submit-button";
import { requestTeams } from "@/app/completar-perfil/teams-action";
import { NOTE_MAX, type TeamChoiceRow } from "@/lib/team-request";
import { showInsideSheet } from "@/components/ui/show-inside-sheet";
import { UnsavedFields } from "@/components/ui/unsaved-fields";
import {
  createRetireFirst,
  useBackDismiss,
} from "@/components/ui/use-back-dismiss";
import { useLeaving } from "@/lib/motion";

const RESULTS: Record<
  string,
  { title: string; message?: string; alert?: boolean }
> = {
  enviado: {
    title: "Pedido enviado",
  },
  retiradas: {
    title: "Pedidos retirados",
    message: "Se retiraron los pedidos de los equipos desmarcados.",
  },
  "sin-cambios": {
    title: "No se creó un pedido nuevo",
    message: "Ya había un pedido para esos equipos. No se envió otro.",
  },
  error: {
    title: "No se pudo guardar",
    message:
      "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
    alert: true,
  },
};

export function TeamRequestForm({
  rows,
  notice,
}: {
  rows: TeamChoiceRow[];
  notice?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  useLeaving(dialog);
  const [dismissed, setDismissed] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const notified = notice ? RESULTS[notice] : undefined;
  // COMP-4: once the result was closed, the dialog goes back to the review
  // content; otherwise «Revisar pedido» kept showing the old result.
  const result = dismissed ? undefined : notified;

  useEffect(() => {
    if (open || (result && !dismissed)) {
      if (dialog.current) showInsideSheet(dialog.current);
    } else if (dialog.current?.open) {
      dialog.current.close();
    }
  }, [open, result, dismissed]);

  // One entry per thing on screen: the review, and the answer after sending.
  const reviewEntry = useBackDismiss(open && !result, close);
  useBackDismiss(Boolean(result), close);
  // Sending redirects: the review's own history entry goes first.
  const send =
    useRef<ReturnType<typeof createRetireFirst<HTMLButtonElement>>>(undefined);
  function sendOnCleanStack(event: React.MouseEvent<HTMLButtonElement>) {
    send.current ??= createRetireFirst(
      reviewEntry.retire,
      (button: HTMLButtonElement) => form.current?.requestSubmit(button),
    );
    void send.current(event, event.currentTarget);
  }

  function review() {
    const values = new FormData(form.current!);
    setSelected(
      values
        .getAll("team")
        .filter((value): value is string => typeof value === "string"),
    );
    setOpen(true);
  }

  // Sending replaces the whole list, so the others stay as they are marked.
  function askAgain(team: string) {
    for (const box of form.current!.querySelectorAll<HTMLInputElement>(
      'input[name="team"]',
    ))
      if (box.value === team) box.checked = true;
    review();
  }

  function close() {
    setOpen(false);
    if (notified) setDismissed(true);
    if (dialog.current?.open) dialog.current.close();
  }

  return (
    <KeepForm
      formRef={form}
      action={async (data) => {
        try {
          return await requestTeams(data);
        } catch (error) {
          unstable_rethrow(error);
          // The reason shows in the form: this dialog would cover it.
          close();
          throw error;
        }
      }}
      className="team-request-form"
    >
      <UnsavedFields description="Lo que escribiste se pierde si salís ahora." />
      {rows.map((row) => (
        <div className="team-request-row" key={row.id}>
          <label className="check">
            <input
              type="checkbox"
              name="team"
              value={row.id}
              defaultChecked={row.state === "checked"}
              disabled={row.state === "member"}
            />
            <span>
              {row.name}
              {row.state === "member" && " · ya participás"}
              {row.offered &&
                !row.status &&
                row.state !== "member" &&
                " · te lo propusieron"}
            </span>
          </label>
          {row.status && (
            <span
              className="st st-wrap"
              data-tone={row.state === "declined" ? "neutral" : "warn"}
            >
              {row.status}
            </span>
          )}
          {row.state === "declined" && (
            <Button
              type="button"
              variant="outline"
              onClick={() => askAgain(row.id)}
            >
              Volver a pedir
              <span className="visually-hidden"> {row.name}</span>
            </Button>
          )}
        </div>
      ))}
      <label className="field">
        <span>Nota (opcional)</span>
        <textarea
          name="note"
          maxLength={NOTE_MAX}
          rows={3}
          placeholder="Por ejemplo, qué instrumento tocás. La leen quien te pidió sumarte y quienes responden el pedido."
        />
      </label>
      <Button type="button" onClick={review}>
        Revisar pedido
      </Button>
      <dialog
        ref={dialog}
        className="team-request-dialog"
        aria-labelledby="team-request-dialog-title"
        aria-modal="true"
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
      >
        <h2 id="team-request-dialog-title">
          {/* Without a message, the title itself is what gets announced. */}
          {result && !result.message ? (
            <span role="status">{result.title}</span>
          ) : (
            (result?.title ?? "Confirmá tu pedido")
          )}
        </h2>
        {result ? (
          <>
            {result.message && (
              <p role={result.alert ? "alert" : "status"}>{result.message}</p>
            )}
            <div className="confirm-actions">
              <Button type="button" onClick={close}>
                Cerrar
              </Button>
            </div>
          </>
        ) : (
          <>
            {selected.length > 0 ? (
              <>
                <p>Vas a pedir participar en:</p>
                <ul>
                  {selected.map((id) => (
                    <li key={id}>
                      {rows.find((row) => row.id === id)?.name ?? id}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p role="alert">
                Sin equipos marcados, se retiran tus pedidos pendientes.
              </p>
            )}
            <div className="confirm-actions">
              <Button type="button" variant="outline" onClick={close}>
                Volver a revisar
              </Button>
              <SubmitButton pendingText="Guardando…" onClick={sendOnCleanStack}>
                {selected.length === 0 ? "Retirar pedidos" : "Enviar pedido"}
              </SubmitButton>
            </div>
          </>
        )}
      </dialog>
    </KeepForm>
  );
}
