import Link from "next/link";
import { addParallelProgram } from "@/app/(interno)/cronograma/[id]/actions";
import { SubmitButton } from "@/components/submit-button";

export type ParallelData = {
  programs: {
    id: string;
    title: string;
    startLocalTime: string;
    status: string;
  }[];
  others: number;
};

/** Programas paralelos del programa principal, y «Otra actividad en curso» para quien no participa. */
export function ParallelPrograms({
  parentId,
  data,
  canAdd,
  error,
}: {
  parentId: string;
  data: ParallelData;
  canAdd: boolean;
  error?: string;
}) {
  if (!canAdd && data.programs.length === 0 && data.others === 0) return null;
  return (
    <section
      aria-label="Programas paralelos"
      className="panel stack parallel-programs"
    >
      <h2>Programas paralelos</h2>
      {data.programs.length > 0 && (
        <div className="editor-toolbar">
          {data.programs.map((p) => (
            <Link key={p.id} href={`/cronograma/${p.id}`} className="pill">
              {p.title} · {p.startLocalTime}
            </Link>
          ))}
        </div>
      )}
      {data.others > 0 && <p className="muted">Otra actividad en curso</p>}
      {error && (
        <p className="notice" role="alert">
          No se pudo agregar el programa paralelo.
        </p>
      )}
      {canAdd && (
        <form action={addParallelProgram} className="parallel-form">
          <input type="hidden" name="parentId" value={parentId} />
          <label className="field">
            Nombre
            <input name="name" required maxLength={80} />
          </label>
          <label className="field">
            Hora
            <input name="start" type="time" required defaultValue="10:00" />
          </label>
          <SubmitButton variant="outline" pendingText="Agregando…">
            Agregar programa paralelo
          </SubmitButton>
        </form>
      )}
    </section>
  );
}
