"use client";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { KeepForm } from "@/components/keep-form";
import { SubmitButton } from "@/components/submit-button";
import type { FieldDefinition } from "@/lib/editor/model";
import { useFieldDraft } from "./use-field-draft";
import { saveBlockType } from "@/app/(interno)/cronograma/catalogos/actions";

export function BlockTypeForm({
  initial,
}: {
  initial?: {
    id: string;
    name: string;
    version: number;
    fields: FieldDefinition[];
  };
}) {
  const [fields, setFields] = useState(initial?.fields ?? []);
  const { draft, set, error, submit, blockPending } = useFieldDraft();
  return (
    <KeepForm
      action={saveBlockType}
      className="editor-fields"
      onSubmit={(event) => {
        if (blockPending()) event.preventDefault();
      }}
    >
      <RequiredLegend />
      <input type="hidden" name="id" value={initial?.id ?? ""} />
      <input type="hidden" name="version" value={initial?.version ?? ""} />
      <input type="hidden" name="fields" value={JSON.stringify(fields)} />
      <label className="field">
        <RequiredLabel>Nombre del tipo</RequiredLabel>
        <input
          name="name"
          defaultValue={initial?.name ?? ""}
          minLength={2}
          maxLength={120}
          required
        />
      </label>
      <ul className="member-list">
        {fields.map((field) => (
          <li key={field.key}>
            <strong>{field.label}</strong> · {field.key} · {field.type}
            <Button
              type="button"
              variant="ghost"
              onClick={() =>
                setFields((items) =>
                  items.filter((item) => item.key !== field.key),
                )
              }
            >
              Quitar campo
            </Button>
          </li>
        ))}
      </ul>
      <div className="field-grid">
        <label className="field">
          Identificador del campo
          <input
            value={draft.key}
            onChange={(event) => set({ key: event.target.value })}
            placeholder="ejemplo_campo"
          />
        </label>
        <label className="field">
          Etiqueta
          <input
            value={draft.label}
            onChange={(event) => set({ label: event.target.value })}
          />
        </label>
        <label className="field">
          Tipo de campo
          <select
            value={draft.type}
            onChange={(event) =>
              set({ type: event.target.value as FieldDefinition["type"] })
            }
          >
            <option value="text">Texto</option>
            <option value="number">Número</option>
            <option value="url">Enlace HTTPS</option>
            <option value="date">Fecha</option>
            <option value="select">Selección</option>
            <option value="checkbox">Casilla</option>
          </select>
        </label>
        {draft.type === "select" && (
          <label className="field">
            Opciones separadas por coma
            <input
              value={draft.options}
              onChange={(event) => set({ options: event.target.value })}
            />
          </label>
        )}
      </div>
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          const field = submit(fields);
          if (field) setFields((items) => [...items, field]);
        }}
      >
        Agregar campo al tipo
      </Button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <SubmitButton pendingText="Guardando…">
        {initial ? "Guardar nueva versión del tipo" : "Crear tipo"}
      </SubmitButton>
    </KeepForm>
  );
}
