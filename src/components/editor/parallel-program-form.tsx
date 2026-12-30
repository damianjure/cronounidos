"use client";

import { keepOnFailure } from "@/lib/keep-on-failure";
import { useActionState } from "react";
import { addParallelProgram } from "@/app/(interno)/cronograma/[id]/actions";
import { SubmitButton } from "@/components/submit-button";

export type ParallelState = { failed: boolean; name: string; start: string };

export function ParallelFields({ state }: { state: ParallelState }) {
  return (
    <>
      <label className="field">
        Nombre
        <input name="name" required maxLength={80} defaultValue={state.name} />
      </label>
      <label className="field">
        Hora
        <input name="start" type="time" required defaultValue={state.start} />
      </label>
      {state.failed && (
        <p className="notice error" role="alert">
          No se pudo agregar el programa paralelo.
        </p>
      )}
      <SubmitButton variant="outline" pendingText="Agregando…">
        {state.failed ? "Reintentar" : "Agregar programa paralelo"}
      </SubmitButton>
    </>
  );
}

export function ParallelProgramForm({ parentId }: { parentId: string }) {
  const [state, submit] = useActionState(
    keepOnFailure<ParallelState>(addParallelProgram, (_, __, form) => ({
      failed: true,
      name: String(form.get("name") ?? ""),
      start: String(form.get("start") ?? ""),
    })),
    {
      failed: false,
      name: "",
      start: "10:00",
    },
  );
  return (
    <details className="parallel-add">
      <summary>+ Agregar programa paralelo</summary>
      <form action={submit} className="parallel-form">
        <input type="hidden" name="parentId" value={parentId} />
        <ParallelFields state={state} />
      </form>
    </details>
  );
}
