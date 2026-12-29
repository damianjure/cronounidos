"use client";
// The bottom bar of who operates: the menu, start, advance and close.
import type { ReactNode } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { LiveSnapshot } from "@/lib/live/model";
import type { liveMenu, LiveMenuAction } from "@/lib/live/menu";
import { LiveActionsMenu } from "./live-actions-menu";
import { LiveCloseConfirm } from "./live-close-confirm";
import { LiveStartConfirm } from "./live-start-confirm";
import type { LiveView } from "./live-view";
import type { useLiveCommands } from "./use-live-commands";

export function LiveActionBar({
  snapshot,
  view,
  menu,
  online,
  pending,
  canTake,
  startWarning,
  chooseMenuAction,
  closeFoldRound,
  setCloseFoldRound,
  confirmStart,
  setConfirmStart,
  operate,
  advance,
  onStage = false,
}: {
  snapshot: LiveSnapshot;
  view: LiveView;
  menu: ReturnType<typeof liveMenu>;
  online: boolean;
  pending: boolean;
  canTake: boolean | null;
  startWarning: string | null;
  chooseMenuAction: (action: LiveMenuAction) => void;
  closeFoldRound: number;
  setCloseFoldRound: (next: (round: number) => number) => void;
  confirmStart: boolean;
  setConfirmStart: (open: boolean) => void;
  operate: ReturnType<typeof useLiveCommands>["operate"];
  advance: ReactNode;
  /** Inside the stage view: no way into it, no notes that take its room. */
  onStage?: boolean;
}) {
  const { canStartClose, active, allDone } = view;
  const canStart =
    snapshot.status === "ready" && canStartClose && canTake !== false;
  return (
    <>
      {!onStage &&
        snapshot.status === "running" &&
        !canStartClose &&
        !allDone && (
          <p className="muted" data-testid="live-lead-note">
            Solo el Coordinador de reunión o Admin puede cerrar la reunión.
          </p>
        )}
      <section
        className="live-actionbar live-actionbar-dark"
        aria-label="Acciones en vivo"
      >
        {startWarning && (
          <p className="live-start-warning" role="alert">
            {startWarning}
          </p>
        )}
        {/* Confirming is one decision: the menu comes back on «Cancelar». */}
        {!(canStart && confirmStart) && (
          <LiveActionsMenu
            everyone={
              onStage
                ? menu.everyone.filter((action) => action !== "stage")
                : menu.everyone
            }
            leaders={menu.leaders}
            more={menu.more}
            previousName={snapshot.previousStep?.name}
            disabled={(action) =>
              action === "message" || action === "note"
                ? action === "message" && !online
                : !online || pending || (action === "finish_block" && !active)
            }
            onSelect={chooseMenuAction}
          />
        )}
        {allDone && canStartClose && (
          <details
            onToggle={(e) => {
              if (!e.currentTarget.open)
                setCloseFoldRound((round) => round + 1);
            }}
          >
            <summary className="button button-primary">Cerrar reunión</summary>
            <LiveCloseConfirm
              key={closeFoldRound}
              disabled={pending || !online}
              onConfirm={() => void operate("close")}
            />
          </details>
        )}
        {snapshot.status === "ready" && !canStartClose ? (
          <p className="muted" data-testid="live-lead-note">
            Solo el Coordinador de reunión o Admin puede iniciar la reunión.
          </p>
        ) : snapshot.status === "ready" && canTake === false ? (
          <p role="status">
            Para iniciar tenés que estar confirmado en esta reunión.{" "}
            <Link href="/bandeja?tab=responder" className="link-action">
              Ver mis pendientes
            </Link>
          </p>
        ) : snapshot.status === "ready" ? (
          confirmStart ? (
            <LiveStartConfirm
              disabled={pending || !online || !snapshot.blocks.length}
              onCancel={() => setConfirmStart(false)}
              onConfirm={() => {
                setConfirmStart(false);
                void operate("start");
              }}
            />
          ) : (
            <Button
              disabled={pending || !online || !snapshot.blocks.length}
              onClick={() => setConfirmStart(true)}
            >
              Iniciar reunión
            </Button>
          )
        ) : !online && advance ? (
          <Button disabled>Esperando conexión…</Button>
        ) : (
          advance
        )}
      </section>
    </>
  );
}
