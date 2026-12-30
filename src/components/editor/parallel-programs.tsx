import Link from "next/link";
import { ParallelProgramForm } from "@/components/editor/parallel-program-form";
import { TapList, TapRow } from "@/components/tap-row";
import { isUuid } from "@/lib/is-uuid";
import type {
  LiveStatus,
  ParallelData,
  ParallelLiveState,
} from "@/lib/parallel";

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

/** A program that has not started says its time instead. */
const LIVE_LABEL: Partial<Record<LiveStatus, string>> = {
  running: "En curso",
  interrupted: "Reunión interrumpida",
  finished: "Finalizada",
};

/**
 * «A la misma hora»: the parallel programs of a meeting, for whoever opens it.
 * Who takes no part in one reads «Otra actividad en curso», without its name.
 */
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
      aria-label="A la misma hora"
      className="panel stack parallel-programs"
    >
      <h2>A la misma hora</h2>
      {(data.programs.length > 0 || data.others > 0) && (
        <div className="card-links">
          <TapList>
            {data.programs.map((p) => (
              <TapRow
                key={p.id}
                href={`/cronograma/${p.id}`}
                title={p.title}
                detail={[
                  p.serving && "Servís acá",
                  (p.live && LIVE_LABEL[p.live]) || p.startLocalTime,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              />
            ))}
            {data.others > 0 && (
              <li className="tap-row">
                <div className="tap-row-static">
                  <span className="tap-row-text">
                    <strong>Otra actividad en curso</strong>
                    <small>No participás</small>
                  </span>
                </div>
              </li>
            )}
          </TapList>
        </div>
      )}
      {canAdd && <ParallelProgramForm parentId={parentId} />}
    </section>
  );
}

/**
 * The way from a parallel program to its own live: it has no tabs, because it
 * is not listed as a meeting. Starting needs `canLead`, the rule the database
 * applies; the console keeps its own guards.
 */
export function ParallelLive({
  id,
  live,
  today,
}: {
  id: string;
  live: ParallelLiveState;
  /** Its day: only then is it the main action of the screen. */
  today: boolean;
}) {
  const started = live.status === "running" || live.status === "interrupted";
  if (!started && !(live.status === "ready" && live.canLead)) return null;
  const operates = live.canOperate || live.canLead;
  return (
    <Link
      className={`button ${operates && (started || today) ? "button-primary" : "button-outline"} parallel-live`}
      href={`/en-vivo/${id}`}
    >
      {!started
        ? "Iniciar en vivo"
        : operates
          ? "Abrir en vivo"
          : "Ver en vivo"}
    </Link>
  );
}
