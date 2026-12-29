"use client";
import { useState } from "react";
import { StatusPill } from "@/components/status-pill";
import { TapList, TapRow } from "@/components/tap-row";
import { missingResponsiblesLabel } from "@/lib/editor/completion";
import type { MissingItem } from "@/lib/meeting-missing";

/** An activity without anybody in charge, opened in the editor itself. */
export type LackingActivity = { key: string; name: string; onOpen: () => void };

/**
 * Above the activities (boceto G): everything the meeting still lacks, said
 * once. Each row opens where it gets fixed. `items` is null when the posts and
 * tasks are not known: then it only counts the activities.
 */
export function MissingCard({
  items,
  activities = [],
}: {
  items: MissingItem[] | null;
  activities?: LackingActivity[];
}) {
  const count = (items?.length ?? 0) + activities.length;
  // Only how it starts: a count that changes never opens or folds it.
  const [open] = useState(count <= 5);
  if (count === 0) return null;
  const title = !items
    ? missingResponsiblesLabel(count)
    : count === 1
      ? "Falta 1 cosa"
      : `Faltan ${count} cosas`;
  return (
    <details className="panel missing-card" open={open}>
      <summary>
        <strong>{title}</strong>{" "}
        <span className="muted">
          {count === 1 ? "No impide publicar" : "No impiden publicar"}
        </span>
      </summary>
      <TapList label={title}>
        {items?.map((item) => (
          <TapRow
            key={item.key}
            href={item.href}
            title={item.title}
            detail={item.detail}
            trail={
              item.critical ? (
                <StatusPill tone="bad" icon="alert">
                  Crítico
                </StatusPill>
              ) : null
            }
          />
        ))}
        {activities.map((activity) => (
          <TapRow
            key={activity.key}
            title={`${activity.name} sin responsable`}
            detail="Actividad"
            onOpen={activity.onOpen}
          />
        ))}
      </TapList>
    </details>
  );
}
