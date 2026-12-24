"use client";
import { useActionState, useId, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { DetailSheet, useDetailStack } from "@/components/ui/detail-sheet";
import { useMobileLayout } from "@/components/use-mobile-layout";
import { addTeamMembers } from "@/app/(interno)/personas/actions";
import {
  addCount,
  MemberChoices,
  type MemberChoice,
} from "@/components/directory/member-choices";
export function AddMembers({
  teamId,
  teamName,
  people,
  children,
}: {
  teamId: string;
  teamName: string;
  people: MemberChoice[];
  children: ReactNode;
}) {
  const mobile = useMobileLayout();
  const sheet = useDetailStack<string>();
  const formId = useId();
  const [selected, setSelected] = useState<string[]>([]);
  const [, add, pending] = useActionState(
    (_: null, form: FormData) => addTeamMembers(form).then(() => null),
    null,
  );
  if (!mobile) return children;
  return (
    <>
      <button
        type="button"
        className="button button-outline"
        onClick={() => {
          setSelected([]);
          sheet.push("add");
        }}
      >
        Agregar integrantes
      </button>
      {sheet.current && (
        <DetailSheet
          title={`Sumar a ${teamName}`}
          onClose={() => sheet.close()}
          footer={
            <Button
              type="submit"
              form={formId}
              disabled={pending || !selected.length}
            >
              {pending ? "Guardando…" : addCount(selected.length)}
            </Button>
          }
        >
          <p className="muted">
            Personas del directorio. No se enviarán invitaciones ni se crearán
            cuentas.
          </p>
          <form id={formId} action={add}>
            <input type="hidden" name="teamId" value={teamId} />
            {selected.map((id) => (
              <input key={id} type="hidden" name="personIds" value={id} />
            ))}
          </form>
          <MemberChoices
            people={people}
            selected={selected}
            onChange={setSelected}
          />
        </DetailSheet>
      )}
    </>
  );
}
