"use client";

import { minutesLabel } from "@/lib/live/model";
import { useState } from "react";
import { KeepForm } from "@/components/keep-form";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { createTemplate } from "@/app/(interno)/cronograma/catalogos/actions";
import { totalMinutes } from "@/lib/editor/template-form";

export type TemplatePosition = {
  teamId: string;
  roleId: string;
  label: string;
  quantity: number;
};

export function TemplateForm({
  name,
  activities,
  positions,
  returnTo,
}: {
  name: string;
  activities: string;
  positions: TemplatePosition[];
  /** Set when the form was opened from «Nueva reunión». */
  returnTo?: { date?: string; volver?: string };
}) {
  const [title, setTitle] = useState(name);
  const [lines, setLines] = useState(activities);
  const [counts, setCounts] = useState(() => positions.map((p) => p.quantity));
  const change = (index: number, step: number) =>
    setCounts((all) =>
      all.map((n, i) =>
        i === index ? Math.min(20, Math.max(0, n + step)) : n,
      ),
    );
  return (
    <KeepForm action={createTemplate} className="panel field-grid">
      {returnTo && (
        <>
          <input type="hidden" name="back" value="nueva" />
          <input type="hidden" name="date" value={returnTo.date ?? ""} />
          <input type="hidden" name="volver" value={returnTo.volver ?? ""} />
        </>
      )}
      <RequiredLegend />
      <label className="field">
        <RequiredLabel>Nombre</RequiredLabel>
        <input
          name="name"
          required
          minLength={2}
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label className="field">
        Actividades: una por línea, con los minutos
        <textarea
          name="activities"
          rows={8}
          value={lines}
          onChange={(e) => setLines(e.target.value)}
        />
        <small className="muted">
          {minutesLabel(totalMinutes(lines) * 60)} en total
        </small>
      </label>
      <fieldset className="field">
        <legend>Puestos</legend>
        {positions.length === 0 && (
          <small className="muted">
            Todavía no hay funciones. La plantilla se guarda solo con las
            actividades.
          </small>
        )}
        {positions.map((p, i) => (
          <div className="stepper-row" key={p.roleId}>
            <span>{p.label}</span>
            <input
              type="hidden"
              name="position"
              value={`${p.teamId}:${p.roleId}:${counts[i]}`}
            />
            <Button
              type="button"
              variant="ghost"
              aria-label={`Quitar un puesto de ${p.label}`}
              disabled={counts[i] === 0}
              onClick={() => change(i, -1)}
            >
              −
            </Button>
            <output aria-label={`Puestos de ${p.label}`}>{counts[i]}</output>
            <Button
              type="button"
              variant="ghost"
              aria-label={`Sumar un puesto de ${p.label}`}
              onClick={() => change(i, 1)}
            >
              +
            </Button>
          </div>
        ))}
      </fieldset>
      <SubmitButton>Guardar plantilla</SubmitButton>
    </KeepForm>
  );
}
