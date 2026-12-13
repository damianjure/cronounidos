"use client";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { DetailSheet } from "@/components/ui/detail-sheet";
import { OverflowMenu } from "@/components/overflow-menu";

// Server-rendered forms retain their actions, optimistic versions and guards.
// Only the chosen action is mounted; opening a sheet never submits a form.
export function PositionActions({
  title,
  assignLabel,
  assignSubtitle,
  vacant,
  assign,
  adjust,
  history,
  open,
}: {
  title: string;
  assignLabel: string;
  /** Team and day, under the sheet title while assigning. */
  assignSubtitle?: string;
  vacant?: boolean;
  assign?: ReactNode;
  adjust?: ReactNode;
  history?: ReactNode;
  /** Arrive with the assignment sheet already open (a decline notice). */
  open?: boolean;
}) {
  const [action, setAction] = useState<"assign" | "adjust" | "history" | null>(
    open && assign ? "assign" : null,
  );
  const labels = {
    assign: assignLabel,
    adjust: "Ajustar puesto",
    history: "Historial de personas",
  };
  if (!assign && !adjust && !history) return null;
  return (
    <>
      <div className="position-actions">
        {assign && (
          <Button variant="outline" onClick={() => setAction("assign")}>
            {vacant && <span aria-hidden="true">+ </span>}
            {assignLabel}
          </Button>
        )}
        {(adjust || history) && (
          <OverflowMenu label={`Más opciones de ${title}`}>
            {adjust && (
              <button type="button" onClick={() => setAction("adjust")}>
                Ajustar puesto
              </button>
            )}
            {history && (
              <button type="button" onClick={() => setAction("history")}>
                Historial de personas
              </button>
            )}
          </OverflowMenu>
        )}
      </div>
      {action && (
        <DetailSheet
          title={title}
          subtitle={
            action === "assign" && assignSubtitle
              ? assignSubtitle
              : labels[action]
          }
          label={`${labels[action]} · ${title}`}
          onClose={() => setAction(null)}
        >
          {{ assign, adjust, history }[action]}
        </DetailSheet>
      )}
    </>
  );
}
