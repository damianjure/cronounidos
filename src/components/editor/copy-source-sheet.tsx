"use client";
import { useState } from "react";
import { DetailSheet, useDetailStack } from "@/components/ui/detail-sheet";
import { weekdayDateLabel } from "@/lib/date-label";
import { argentinaDate } from "@/lib/schedule-list";
import { groupCopySources, type PreviousMeeting } from "@/lib/new-meeting";

/**
 * «Copiar una reunión» (plan UI/UX 17/12/2026): the card opens a sheet with the
 * sources under «Pasadas» and «Próximas», in the order `latestPerMeeting`
 * already gives, a few of each and «Ver N más» for the rest.
 */
export function CopySourceCard({
  rows,
  onPick,
}: {
  rows: PreviousMeeting[];
  onPick: (id: string) => void;
}) {
  const sheet = useDetailStack<true>();
  return (
    <div className="panel source-card">
      <button
        type="button"
        className="source-pick"
        onClick={() => sheet.openRoot(true)}
      >
        <strong>Copiar una reunión</strong>
        <span className="muted">Trae actividades, puestos y personas</span>
      </button>
      {sheet.current && (
        <DetailSheet title="Copiar una reunión" onClose={() => sheet.close()}>
          <CopySourceList
            rows={rows}
            onPick={(id) => sheet.close(() => onPick(id))}
          />
        </DetailSheet>
      )}
    </div>
  );
}

function CopySourceList({
  rows,
  onPick,
}: {
  rows: PreviousMeeting[];
  onPick: (id: string) => void;
}) {
  const [today] = useState(() => argentinaDate(new Date()));
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const groups = groupCopySources(rows, today);
  const sections = [
    {
      key: "past",
      title: "Pasadas",
      all: groups.past,
      shown: groups.visiblePast,
      more: groups.morePast,
    },
    {
      key: "ahead",
      title: "Próximas",
      all: groups.ahead,
      shown: groups.visibleAhead,
      more: groups.moreAhead,
    },
  ].filter((section) => section.all.length > 0);
  return (
    <div className="copy-sources">
      {sections.map((section) => {
        const list = expanded[section.key] ? section.all : section.shown;
        return (
          <section key={section.key} aria-label={section.title}>
            <h3 className="copy-sources-title">{section.title}</h3>
            <ul className="source-list panel">
              {list.map((m) => (
                <li key={m.id}>
                  <button type="button" onClick={() => onPick(m.id)}>
                    <span>
                      <strong>{m.title}</strong>
                      <span className="muted">
                        {weekdayDateLabel(m.date)} · {m.startLocalTime}
                      </span>
                    </span>
                    <span aria-hidden="true" className="muted">
                      ›
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {section.more > 0 && !expanded[section.key] && (
              <button
                type="button"
                className="button button-ghost"
                onClick={() =>
                  setExpanded((before) => ({ ...before, [section.key]: true }))
                }
              >
                Ver {section.more} más
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
}
