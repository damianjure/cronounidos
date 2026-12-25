"use client";
import { Button } from "@/components/ui/button";
import type { useConfirm } from "@/components/ui/confirm-dialog";
import {
  validateFields,
  type Catalog,
  type EditorBlock,
} from "@/lib/editor/model";
import { CustomFields } from "./custom-fields";

/** «Opciones avanzadas», inside «Más»: own fields and a newer definition. */
export function DetailAdvanced({
  active,
  busy,
  confirm,
  currentType,
  edit,
}: {
  active: EditorBlock;
  busy: boolean;
  confirm: ReturnType<typeof useConfirm>[1];
  currentType: Catalog["blockTypes"][number] | undefined;
  edit: (patch: Partial<EditorBlock>) => void;
}) {
  return (
    <details
      className="editor-choices advanced-fields"
      data-detail-section="advanced"
    >
      <summary>Opciones avanzadas</summary>
      <CustomFields
        schema={active.fieldSchema}
        values={active.customFields}
        disabled={busy}
        onSchema={(fieldSchema) => edit({ fieldSchema })}
        onValues={(customFields) => edit({ customFields })}
      />
      {currentType &&
        JSON.stringify(currentType.fieldSchema) !==
          JSON.stringify(active.fieldSchema) && (
          <div className="notice">
            <p>
              Hay una versión nueva de este tipo. Esta actividad conserva su
              definición hasta que decidas actualizarla.
            </p>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={async () => {
                if (
                  !(await confirm({
                    title: "¿Aplicar la definición actual a esta actividad?",
                    description:
                      "Los valores incompatibles se quitarán del borrador. La agenda publicada no cambia hasta publicar.",
                    confirmLabel: "Aplicar definición",
                    cancelLabel: "Mantener la actual",
                  }))
                )
                  return;
                const compatible = Object.fromEntries(
                  Object.entries(active.customFields).filter(([key, value]) => {
                    const field = currentType.fieldSchema.find(
                      (item) => item.key === key,
                    );
                    if (!field) return false;
                    let invalid = false;
                    validateFields([field], { [key]: value }, () => {
                      invalid = true;
                    });
                    return !invalid;
                  }),
                );
                edit({
                  fieldSchema: currentType.fieldSchema,
                  customFields: compatible,
                });
              }}
            >
              Aplicar definición a esta actividad
            </Button>
          </div>
        )}
    </details>
  );
}
