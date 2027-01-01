"use client";
import { useRef, useState } from "react";
import type { useReasonPrompt } from "@/components/ui/reason-dialog";
import type { unavailableOn } from "@/lib/availability/model";
import { justifyUnavailable } from "@/app/(interno)/disponibilidad/actions";
import type { Catalog, EditorBlock, EditorSnapshot } from "@/lib/editor/model";
import { toggleResponsible } from "@/lib/staffing/responsible-list";

/** Who leads the activity: the team of the list and adding or taking out. */
export function useDetailResponsibles({
  active,
  askReason,
  catalog,
  edit,
  setError,
  snapshot,
  unavailable,
}: {
  active: EditorBlock | undefined;
  askReason: ReturnType<typeof useReasonPrompt>[1];
  catalog: Catalog;
  edit: (patch: Partial<EditorBlock>) => void;
  setError: (message: string) => void;
  snapshot: EditorSnapshot;
  unavailable: ReturnType<typeof unavailableOn>;
}) {
  // The list starts on the activity's main team until another one is chosen.
  const [chosenTeam, setChosenTeam] = useState<{
    key: string;
    id: string;
  } | null>(null);
  const listKey = `${active?.clientKey}:${active?.teamId ?? ""}`;
  const team =
    chosenTeam?.key === listKey ? chosenTeam.id : (active?.teamId ?? "");
  // Rows taken out with a tap, to give them back as they were.
  const removed = useRef(new Map<string, EditorBlock["responsibles"]>());
  /** False when nothing changed: no reason given, or it was not saved. */
  async function toggle(personId: string): Promise<boolean> {
    if (!active) return false;
    const key = `${active.clientKey}:${personId}`;
    const before = removed.current.get(key);
    const next = toggleResponsible(active.responsibles, personId, team, before);
    if (next.removed) removed.current.set(key, next.removed);
    else if (!before && unavailable.has(personId)) {
      const name =
        catalog.people.find((p) => p.id === personId)?.name ?? "Esta persona";
      const reason = await askReason({
        title: `${name} marcó que no está disponible ese día`,
        description:
          "Podés agregarla igual: el motivo queda registrado para Coordinación.",
        confirmLabel: "Agregar con motivo",
        cancelLabel: "Elegir a otra persona",
      });
      if (!reason) return false;
      const justified = await justifyUnavailable(
        snapshot.meetingId,
        personId,
        reason,
        snapshot.metadata.date,
      );
      if (!justified.ok) {
        setError(justified.message);
        return false;
      }
    }
    edit({ responsibles: next.responsibles });
    return true;
  }
  return { listKey, setChosenTeam, team, toggle };
}
