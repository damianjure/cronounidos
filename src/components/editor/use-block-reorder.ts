"use client";
import { useState } from "react";
import {
  type Modifier,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  closestCenter,
  type DndContextProps,
  type DragEndEvent,
} from "@dnd-kit/core";
import type { EditorSnapshot } from "@/lib/editor/model";

// dnd-kit modifier: keep only the vertical movement of the dragged card.
const lockVerticalAxis: Modifier = ({ transform }) => ({ ...transform, x: 0 });

/** Reordering the activities, by keyboard and by dragging the handle. */
export function useBlockReorder({
  snapshot,
  requestMove,
}: {
  snapshot: EditorSnapshot;
  requestMove: (key: string, target: number) => void;
}) {
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [keyboardDrag, setKeyboardDrag] = useState<{
    key: string;
    target: number;
  } | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 7 } }),
    // The handle has touch-action: none, so it never scrolls: a short distance
    // starts the drag without the wait a delay would add.
    useSensor(TouchSensor, {
      activationConstraint: { distance: 4 },
    }),
  );
  function keyboardToggle(key: string) {
    if (keyboardDrag?.key === key) {
      const before = snapshot.blocks.findIndex(
        (block) => block.clientKey === key,
      );
      const target = keyboardDrag.target;
      setKeyboardDrag(null);
      if (before !== target) requestMove(key, target);
      return;
    }
    const index = snapshot.blocks.findIndex((block) => block.clientKey === key);
    if (index >= 0) setKeyboardDrag({ key, target: index });
  }
  function keyboardMove(key: string, offset: number) {
    setKeyboardDrag((current) =>
      current?.key === key
        ? {
            key,
            target: Math.max(
              0,
              Math.min(snapshot.blocks.length - 1, current.target + offset),
            ),
          }
        : current,
    );
  }
  function dragEnd(event: DragEndEvent) {
    setDragOverId(null);
    setDragging(false);
    if (!event.over || event.active.id === event.over.id) return;
    const target = snapshot.blocks.findIndex(
      (b) => b.clientKey === event.over?.id,
    );
    if (target < 0) return;
    requestMove(String(event.active.id), target);
  }
  const dndProps: DndContextProps = {
    sensors,
    accessibility: {
      screenReaderInstructions: {
        draggable:
          "Para mover una actividad, presioná Espacio, usá las flechas y confirmá con Espacio. Escape cancela.",
      },
      announcements: {
        onDragStart: ({ active }) =>
          `Moviendo ${snapshot.blocks.find((block) => block.clientKey === active.id)?.name ?? "actividad"}.`,
        onDragOver: ({ over }) =>
          over
            ? `Destino: posición ${snapshot.blocks.findIndex((block) => block.clientKey === over.id) + 1} de ${snapshot.blocks.length}.`
            : "Fuera de la lista.",
        onDragEnd: ({ active, over }) =>
          over
            ? `${snapshot.blocks.find((block) => block.clientKey === active.id)?.name ?? "Actividad"} soltada en posición ${snapshot.blocks.findIndex((block) => block.clientKey === over.id) + 1}.`
            : "Movimiento cancelado.",
        onDragCancel: () => "Movimiento cancelado.",
      },
    },
    collisionDetection: closestCenter,
    // The list only reorders vertically: pin the card to that axis so
    // it does not slide sideways under the finger.
    modifiers: [lockVerticalAxis],
    onDragStart: () => setDragging(true),
    onDragOver: (event) =>
      setDragOverId(event.over ? String(event.over.id) : null),
    onDragCancel: () => {
      setDragOverId(null);
      setDragging(false);
    },
    onDragEnd: dragEnd,
  };
  return {
    dndProps,
    dragging,
    keyboardDrag,
    dragOverId,
    keyboardToggle,
    keyboardMove,
    keyboardCancel: () => setKeyboardDrag(null),
  };
}
