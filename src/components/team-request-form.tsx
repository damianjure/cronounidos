"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/submit-button";
import { requestTeams } from "@/app/completar-perfil/teams-action";
import { NOTE_MAX, type TeamChoiceRow } from "@/lib/team-request";
import { UnsavedFields } from "@/components/ui/unsaved-fields";

const RESULTS: Record<
  string,
  { title: string; message: string; alert?: boolean }
> = {
  enviado: {
    title: "Solicitud enviada",
    message:
      "El pedido quedó pendiente de revisión. No tendrás acceso al equipo hasta que lo acepte Admin o su responsable.",
  },
  retiradas: {
    title: "Solicitudes retiradas",
    message:
      "No se creó ninguna solicitud nueva. Se retiran las solicitudes pendientes de los equipos desmarcados; si no había ninguna, nada cambia.",
  },
  "sin-cambios": {
    title: "No se creó una solicitud nueva",
    message:
      "Puede que esos equipos ya tengan una solicitud pendiente o que una solicitud anterior haya sido resuelta. No se confirmó un nuevo pedido.",
  },
  error: {
    title: "No se pudo guardar",
    message:
      "No se pudo actualizar el pedido. Tus cambios no se confirmaron; intentá nuevamente.",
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
  const [dismissed, setDismissed] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const notified = notice ? RESULTS[notice] : undefined;
  // COMP-4: once the result was closed, the dialog goes back to the review
  // content; otherwise «Revisar solicitud» kept showing the old result.
  const result = dismissed ? undefined : notified;

  useEffect(() => {
    if (open || (result && !dismissed)) {
      if (!dialog.current?.open) dialog.current?.showModal();
    } else if (dialog.current?.open) {
      dialog.current.close();
    }
  }, [open, result, dismissed]);

  function review() {
    const values = new FormData(form.current!);
    setSelected(
      values
        .getAll("team")
        .filter((value): value is string => typeof value === "string"),
    );
    setOpen(true);
  }

  function close() {
    setOpen(false);
    if (notified) setDismissed(true);
    if (dialog.current?.open) dialog.current.close();
  }

  return (
    <form ref={form} action={requestTeams} className="team-request-form">
      <UnsavedFields
        title="¿Salir sin enviar el pedido?"
        description="Lo que escribiste se pierde si salís ahora."
        confirmLabel="Salir sin enviar"
      />
      {rows.map((row) => (
        <label className="check" key={row.id}>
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
            {row.offered && row.state !== "member" && " · te lo propusieron"}
          </span>
        </label>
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
        Revisar solicitud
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
          {result?.title ?? "Confirmá tu pedido"}
        </h2>
        {result ? (
          <>
            <p role={result.alert ? "alert" : "status"}>{result.message}</p>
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
                <p>
                  Es una solicitud, no concede acceso. Admin o el responsable de
                  cada equipo debe aceptarla.
                </p>
              </>
            ) : (
              <p role="alert">
                No seleccionaste equipos. Si confirmás, se retirarán tus
                solicitudes pendientes; no se enviará ningún pedido nuevo.
              </p>
            )}
            <div className="confirm-actions">
              <Button type="button" variant="outline" onClick={close}>
                Volver a revisar
              </Button>
              <SubmitButton pendingText="Guardando…">
                {selected.length === 0
                  ? "Retirar solicitudes"
                  : "Enviar solicitud"}
              </SubmitButton>
            </div>
          </>
        )}
      </dialog>
    </form>
  );
}
