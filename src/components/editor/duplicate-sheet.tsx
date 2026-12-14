"use client";
import { useState } from "react";
import { SheetDialog } from "@/components/account-sheet";
import { Button } from "@/components/ui/button";
import { RequiredLabel } from "@/components/ui/required";
import { defaultCopyOptions, type CopyOptions } from "@/lib/editor/model";

const copyLabels: Record<keyof CopyOptions, string> = {
  structure: "Estructura y duraciones",
  responsibles: "Responsables",
  songs: "Canciones",
  announcements: "Anuncios",
  notes: "Notas y mensaje",
  resources: "Recursos",
};

/** One week after `date` (YYYY-MM-DD), the date a copy starts with. */
export function weekAfter(date: string) {
  const day = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(day.getTime())) return date;
  day.setUTCDate(day.getUTCDate() + 7);
  return day.toISOString().slice(0, 10);
}

/** What a copy brings; shared with «Copiar la anterior». */
export function CopyFold({
  options,
  disabled,
  onChange,
}: {
  options: CopyOptions;
  disabled: boolean;
  onChange: (next: CopyOptions) => void;
}) {
  return (
    <>
      <details className="page-help">
        <summary>Qué se copia</summary>
        <fieldset disabled={disabled} className="copy-options">
          {(Object.keys(copyLabels) as (keyof CopyOptions)[]).map((key) => (
            <label key={key}>
              <input
                type="checkbox"
                name={`copy_${key}`}
                checked={options[key]}
                onChange={(e) =>
                  onChange({ ...options, [key]: e.target.checked })
                }
              />
              {key === "responsibles" ? (
                <span>
                  {copyLabels[key]}
                  <br />
                  <small className="muted">
                    Quién está a cargo de cada actividad y puesto.
                  </small>
                </span>
              ) : (
                copyLabels[key]
              )}
            </label>
          ))}
        </fieldset>
      </details>
      <p className="muted">
        Las personas quedan por confirmar, salvo quien ya dijo que puede ese
        día.
      </p>
    </>
  );
}

/** «Duplicar reunión»: the date is asked before anything is copied. */
export function DuplicateSheet({
  dialogRef,
  title,
  date,
  startLocalTime,
  busy,
  onDuplicate,
}: {
  dialogRef: React.RefObject<HTMLDialogElement | null>;
  title: string;
  date: string;
  startLocalTime: string;
  busy: boolean;
  onDuplicate: (copy: {
    title: string;
    date: string;
    startLocalTime: string;
    options: CopyOptions;
  }) => Promise<string | null>;
}) {
  const [options, setOptions] = useState(defaultCopyOptions);
  const [error, setError] = useState("");
  return (
    <SheetDialog id="duplicar" title="Duplicar reunión" dialogRef={dialogRef}>
      <form
        // The meeting can change while the sheet is closed: fresh defaults.
        key={`${date}|${startLocalTime}|${title}`}
        className="field-grid"
        onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setError("");
          const failed = await onDuplicate({
            title: String(data.get("title")),
            date: String(data.get("date")),
            startLocalTime: String(data.get("startLocalTime")),
            options,
          });
          if (failed) setError(failed);
          else dialogRef.current?.close();
        }}
      >
        <label className="field">
          <RequiredLabel>Fecha de la nueva</RequiredLabel>
          <input
            type="date"
            name="date"
            defaultValue={weekAfter(date)}
            required
          />
        </label>
        <label className="field">
          <RequiredLabel>Hora de inicio</RequiredLabel>
          <input
            type="time"
            name="startLocalTime"
            defaultValue={startLocalTime}
            required
          />
        </label>
        <label className="field">
          <RequiredLabel>Título</RequiredLabel>
          <input
            name="title"
            defaultValue={title}
            minLength={2}
            maxLength={120}
            required
          />
        </label>
        <CopyFold options={options} disabled={busy} onChange={setOptions} />
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy}>
          Duplicar
        </Button>
      </form>
    </SheetDialog>
  );
}
