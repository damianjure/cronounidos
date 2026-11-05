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
  assign,
  adjust,
  history,
}: {
  title: string;
  assignLabel: string;
  assign?: ReactNode;
  adjust?: ReactNode;
  history?: ReactNode;
}) {
  const [action, setAction] = useState<"assign" | "adjust" | "history" | null>(
    null,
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
          subtitle={labels[action]}
          label={`${labels[action]} · ${title}`}
          onClose={() => setAction(null)}
        >
          {{ assign, adjust, history }[action]}
        </DetailSheet>
      )}
    </>
  );
}
