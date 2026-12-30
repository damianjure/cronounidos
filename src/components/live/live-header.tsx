"use client";
// Title, clock, connection state and the ways out, plus the notices that go
// right under them.
import type { RefObject } from "react";
import Link from "next/link";
import { LogOut, Monitor } from "lucide-react";
import { Button } from "@/components/ui/button";
import { timeLabel } from "@/lib/date-label";
import type { LiveSnapshot } from "@/lib/live/model";
import { prestartSummary } from "@/lib/live/presentation";
import type { LiveView } from "./live-view";

export function LiveHeader({
  snapshot,
  view,
  now,
  online,
  realtime,
  screenAwake,
  operating,
  stageTrigger,
  setStage,
  lastSyncAt,
  retrying,
  retryConnection,
  retryNote,
  message,
  answersHref,
}: {
  snapshot: LiveSnapshot;
  view: LiveView;
  now: number;
  online: boolean;
  realtime: boolean;
  screenAwake: boolean;
  operating: boolean;
  stageTrigger: RefObject<HTMLButtonElement | null>;
  setStage: (open: boolean) => void;
  lastSyncAt: number;
  retrying: boolean;
  retryConnection: () => Promise<void>;
  retryNote: string;
  message: string;
  answersHref: string;
}) {
  const { waiting, finished, interrupted, timing, clock, pendingAnswers } =
    view;
  return (
    <>
      <div className="page-heading live-heading">
        <div>
          <h1>En vivo · {snapshot.title}</h1>
          {!snapshot.canOperate && (
            <p>
              <span className="pill live-readonly">Solo ver</span>
              <span className="visually-hidden">
                Para operar se necesita permiso de operación en vivo.
              </span>
            </p>
          )}
          <div className="live-meta">
            <p className="muted live-clock" data-waiting={waiting || undefined}>
              <time>{timeLabel(now, snapshot.timezone)}</time>
              {!interrupted &&
                ` · ${finished ? "cerró" : "termina"} ${clock(timing.eta)}`}
            </p>
            <p
              className="live-sync"
              role="status"
              data-state={!online ? "offline" : realtime ? "live" : "polling"}
            >
              <span className="live-sync-dot" aria-hidden="true" />
              {!online
                ? "Sin conexión"
                : realtime
                  ? "En línea"
                  : "Actualización cada 10 s"}
              {screenAwake && (
                <span
                  className="live-awake"
                  role="img"
                  aria-label="Pantalla siempre encendida"
                  title="Pantalla siempre encendida"
                >
                  <Monitor size={14} aria-hidden="true" />
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="editor-toolbar">
          {!finished && !operating && (
            <Button
              ref={stageTrigger}
              className="live-stage-open"
              variant="outline"
              onClick={() => setStage(true)}
            >
              <Monitor size={20} aria-hidden="true" />
              <span className="live-stage-open-label">Vista escenario</span>
            </Button>
          )}
          <Link
            className="button button-outline live-toolbar-wide"
            href={`/cronograma/${snapshot.meetingId}/en-vivo`}
          >
            Reunión
          </Link>
          <Link className="button button-outline live-exit" href="/inicio">
            <LogOut size={20} aria-hidden="true" />
            Salir
          </Link>
        </div>
      </div>
      {!online && (
        <section
          className="live-offline"
          role="status"
          aria-label="Sin conexión"
          data-testid="live-offline"
        >
          <p>
            <strong>
              Sin conexión · lo que ves es de las{" "}
              {timeLabel(lastSyncAt, snapshot.timezone)}.
            </strong>{" "}
            {snapshot.canOperate && !finished
              ? "No podés avanzar hasta volver a conectarte."
              : "Se actualiza sola cuando vuelva la conexión."}
          </p>
          <Button
            variant="outline"
            disabled={retrying}
            onClick={() => void retryConnection()}
          >
            {retrying ? "Consultando…" : "Reintentar conexión"}
          </Button>
          {retryNote && <p role="status">{retryNote}</p>}
        </section>
      )}
      {message && online && (
        <p role="alert" className="notice error">
          {message}
        </p>
      )}
      {snapshot.status === "ready" && pendingAnswers > 0 && (
        <p className="live-prestart">
          <span>
            Antes de empezar: {prestartSummary(snapshot.confirmations)}
          </span>
          <Link className="button button-outline" href={answersHref}>
            Ver respuestas
          </Link>
        </p>
      )}
    </>
  );
}
