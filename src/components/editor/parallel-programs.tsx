import Link from "next/link";
import { ParallelProgramForm } from "@/components/editor/parallel-program-form";
import { TapList, TapRow } from "@/components/tap-row";
import { isUuid } from "@/lib/is-uuid";

export type ParallelData = {
  programs: {
    id: string;
    title: string;
    startLocalTime: string;
    status: string;
  }[];
  others: number;
};

/** Confirmación en el programa paralelo recién creado, con la vuelta al principal. */
export function ParallelCreated({ parentId }: { parentId: string }) {
  if (!isUuid(parentId)) return null;
  return (
    <p className="notice" role="status">
      Programa paralelo creado.{" "}
      <Link href={`/cronograma/${parentId}`}>Ver el programa principal</Link>
    </p>
  );
}

/** Programas paralelos del programa principal, y «Otra actividad en curso» para quien no participa. */
export function ParallelPrograms({
  parentId,
  data,
  canAdd,
}: {
  parentId: string;
  data: ParallelData;
  canAdd: boolean;
}) {
  if (!canAdd && data.programs.length === 0 && data.others === 0) return null;
  return (
    <section
      aria-label="Programas paralelos"
      className="panel stack parallel-programs"
    >
      <h2>Programas paralelos</h2>
      {data.programs.length > 0 && (
        <div className="card-links">
          <TapList>
            {data.programs.map((p) => (
              <TapRow
                key={p.id}
                href={`/cronograma/${p.id}`}
                title={p.title}
                detail={p.startLocalTime}
              />
            ))}
          </TapList>
        </div>
      )}
      {data.others > 0 && <p className="muted">Otra actividad en curso</p>}
      {canAdd && <ParallelProgramForm parentId={parentId} />}
    </section>
  );
}
