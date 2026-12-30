"use client";
import { KeepForm } from "@/components/keep-form";
import type { RefObject } from "react";
import { SheetDialog } from "@/components/account-sheet";
import { SubmitButton } from "@/components/submit-button";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { saveTemplate } from "@/app/(interno)/cronograma/catalogos/actions";
import type { EditorSnapshot } from "@/lib/editor/model";

/** «Guardar como plantilla»: opened from «Más acciones». */
export function TemplateSheet({
  dialogRef,
  snapshot,
  disabled,
}: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  snapshot: EditorSnapshot;
  disabled: boolean;
}) {
  return (
    <SheetDialog
      id="plantilla"
      title="Guardar como plantilla"
      dialogRef={dialogRef}
    >
      <KeepForm action={saveTemplate} className="field-grid">
        <RequiredLegend />
        <input type="hidden" name="meetingId" value={snapshot.meetingId} />
        <input type="hidden" name="version" value={snapshot.version} />
        <label className="field">
          <RequiredLabel>Nombre de la plantilla</RequiredLabel>
          <input
            name="name"
            defaultValue={snapshot.metadata.title}
            minLength={2}
            maxLength={120}
            required
          />
        </label>
        <SubmitButton
          disabled={disabled}
          variant="outline"
          pendingText="Guardando…"
        >
          Guardar como plantilla
        </SubmitButton>
      </KeepForm>
    </SheetDialog>
  );
}
