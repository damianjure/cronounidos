"use client";

import { useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { CustomFields } from "@/components/editor/custom-fields";
import type { EditorBlock, FieldDefinition } from "@/lib/editor/model";
import { saveTeamFields } from "@/app/(interno)/cronograma/[id]/equipos/[teamId]/actions";

export function TeamCustomFields({
  meetingId,
  teamId,
  blockId,
  moment,
  version,
  schema,
  initialValues,
}: {
  meetingId: string;
  teamId: string;
  blockId: string;
  moment?: number;
  version: number;
  schema: FieldDefinition[];
  initialValues: EditorBlock["customFields"];
}) {
  const [values, setValues] = useState(initialValues);
  if (!schema.length) return null;
  return (
    <form action={saveTeamFields} className="editor-fields">
      <input type="hidden" name="meetingId" value={meetingId} />
      <input type="hidden" name="teamId" value={teamId} />
      <input type="hidden" name="blockId" value={blockId} />
      <input type="hidden" name="moment" value={moment} />
      <input type="hidden" name="version" value={version} />
      <input type="hidden" name="values" value={JSON.stringify(values)} />
      <CustomFields
        schema={schema}
        values={values}
        onSchema={() => {}}
        onValues={setValues}
        disabled={false}
        allowSchemaEditing={false}
      />
      <SubmitButton variant="outline" pendingText="Guardando…">
        Guardar campos
      </SubmitButton>
    </form>
  );
}
