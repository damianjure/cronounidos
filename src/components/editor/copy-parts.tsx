"use client";
import { useState } from "react";
import { copyOptionsSummary } from "@/lib/new-meeting";
import type { CopyOptions } from "@/lib/editor/model";

const copyLabels: Record<keyof CopyOptions, string> = {
  structure: "Estructura y duraciones",
  responsibles: "Responsables",
  songs: "Canciones",
  announcements: "Anuncios",
  notes: "Notas y mensaje",
  resources: "Recursos",
};

/**
 * «Qué se copia» as one line with its value and «Cambiar» (plan UI/UX
 * 17/12/2026). The checkboxes stay in the form, only hidden, so they are sent
 * whether or not the list was opened.
 */
export function CopyParts({
  options,
  disabled,
  onChange,
}: {
  options: CopyOptions;
  disabled: boolean;
  onChange: (next: CopyOptions) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="copy-parts">
      <div className="copy-parts-row">
        <span className="copy-parts-text">
          <strong>Qué se copia</strong>
          <small className="muted">{copyOptionsSummary(options)}</small>
        </span>
        <button
          type="button"
          className="button button-ghost"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "Listo" : "Cambiar"}
        </button>
      </div>
      <fieldset disabled={disabled} className="copy-options" hidden={!open}>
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
      <small className="muted">
        Las personas quedan por confirmar, salvo quien ya dijo que puede ese
        día.
      </small>
    </div>
  );
}
