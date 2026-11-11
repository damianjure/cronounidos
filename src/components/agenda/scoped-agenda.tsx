"use client";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { AgendaView } from "@/components/agenda/agenda-view";
import {
  scopeAgenda,
  type AgendaBlock,
  type AgendaScope,
} from "@/lib/agenda/model";

const LABELS: Record<AgendaScope, string> = {
  all: "Todo",
  mine: "Mío",
  team: "Mi equipo",
};

// Todo / Mío / Mi equipo over the same schedule. The default is Todo: the
// choice is local to this screen and nothing about it goes into the URL.
export function ScopedAgenda({
  blocks,
  editHref,
  personalized,
}: {
  blocks: AgendaBlock[];
  editHref?: string;
  personalized: boolean;
}) {
  const [scope, setScope] = useState<AgendaScope>("all");
  // A shared literal name joins every copy in the document into one radio
  // group (e.g. the streamed copy before React swaps it in), and checking one
  // copy unchecks the other behind React's back.
  const group = useId();
  if (!personalized) return <AgendaView blocks={blocks} editHref={editHref} />;
  const { visible, hidden } = scopeAgenda(blocks, scope);
  const count = (s: AgendaScope) => scopeAgenda(blocks, s).visible.length;
  return (
    <>
      <fieldset className="agenda-scope">
        <legend>Ver actividades</legend>
        {(Object.keys(LABELS) as AgendaScope[]).map((s) => (
          <label key={s}>
            <input
              type="radio"
              name={group}
              checked={scope === s}
              onChange={() => setScope(s)}
            />{" "}
            {LABELS[s]} ({count(s)})
          </label>
        ))}
      </fieldset>
      {scope !== "all" && (
        <p className="notice" role="status">
          Filtro activo: {LABELS[scope]}.{" "}
          {hidden > 0
            ? `Se ocultan ${hidden} actividad${hidden === 1 ? "" : "es"}, por eso los horarios pueden saltar.`
            : "No se oculta ninguna actividad."}{" "}
          <Button variant="outline" onClick={() => setScope("all")}>
            Volver a Todo
          </Button>
        </p>
      )}
      {scope !== "all" && !visible.length && (
        <p className="empty muted">
          {scope === "mine"
            ? "No tenés actividades asignadas en esta reunión."
            : "Tu equipo no tiene actividades en esta reunión."}
        </p>
      )}
      <AgendaView
        blocks={visible}
        editHref={editHref}
        hideEmpty={scope !== "all"}
      />
    </>
  );
}
