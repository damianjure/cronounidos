"use client";
import { useId, useState } from "react";
import { Pencil, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  MAX_PUBLIC_LINES,
  lineOffset,
  lineTime,
  type AgendaChoice,
  type AgendaRow,
} from "@/lib/editor/public-agenda";

function ActivityRow({
  row,
  time,
  onChange,
}: {
  row: AgendaRow;
  time?: string;
  onChange: (next: AgendaRow) => void;
}) {
  const [writing, setWriting] = useState(false);
  const id = useId();
  const reads = row.free ? "Libre" : row.publicName.trim() || row.name;
  return (
    <li data-off={!row.show || undefined}>
      <div className="pubag-row">
        <label>
          <input
            type="checkbox"
            checked={row.show}
            onChange={(e) => onChange({ ...row, show: e.target.checked })}
          />
          {time && <span className="pubag-time">{time}</span>}
          <span className="pubag-name">
            <strong>{reads}</strong>
            {reads !== row.name && <small>En el programa: {row.name}</small>}
          </span>
        </label>
        {row.show && !row.free && (
          <button
            type="button"
            className="icon-button"
            aria-label={`Cambiar cómo se lee ${row.name}`}
            aria-expanded={writing}
            aria-controls={id}
            onClick={() => setWriting((v) => !v)}
          >
            <Pencil size={18} aria-hidden="true" />
          </button>
        )}
      </div>
      {writing && row.show && (
        <label className="field" id={id}>
          Cómo se lee en la agenda
          <input
            autoFocus
            maxLength={200}
            placeholder={row.name}
            value={row.publicName}
            onChange={(e) => onChange({ ...row, publicName: e.target.value })}
          />
        </label>
      )}
    </li>
  );
}

/**
 * What the public agenda shows, one row per activity, and the lines of its
 * own. Used when publishing (with the times of that meeting) and by the
 * church's template, which has no start: there a line says its minutes.
 */
export function PublicAgendaFields({
  choice,
  start,
  times = {},
  onChange,
}: {
  choice: AgendaChoice;
  /** «11:00»; absent in the template. */
  start?: string;
  times?: Record<string, string>;
  onChange: (next: AgendaChoice) => void;
}) {
  const line = (index: number, next: Partial<AgendaChoice["lines"][number]>) =>
    onChange({
      ...choice,
      lines: choice.lines.map((l, i) => (i === index ? { ...l, ...next } : l)),
    });
  return (
    <>
      <ul className="pubag-list">
        {choice.rows.map((row) => (
          <ActivityRow
            key={row.clientKey}
            row={row}
            time={times[row.clientKey]}
            onChange={(next) =>
              onChange({
                ...choice,
                rows: choice.rows.map((r) =>
                  r.clientKey === next.clientKey ? next : r,
                ),
              })
            }
          />
        ))}
        {choice.lines.map((l, i) => (
          <li key={`line-${i}`} className="pubag-line">
            {start ? (
              <input
                type="time"
                aria-label={`Hora del renglón ${i + 1}`}
                value={lineTime(start, l.offsetMinutes)}
                onChange={(e) =>
                  e.target.value &&
                  line(i, { offsetMinutes: lineOffset(start, e.target.value) })
                }
              />
            ) : (
              <label className="pubag-minutes">
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={1440}
                  value={l.offsetMinutes}
                  onChange={(e) =>
                    line(i, {
                      offsetMinutes: Math.min(
                        1440,
                        Math.max(0, Math.trunc(Number(e.target.value)) || 0),
                      ),
                    })
                  }
                />
                <small>min desde el comienzo</small>
              </label>
            )}
            <input
              aria-label={`Texto del renglón ${i + 1}`}
              placeholder="Ej.: Café para todos"
              maxLength={200}
              value={l.text}
              onChange={(e) => line(i, { text: e.target.value })}
            />
            <button
              type="button"
              className="icon-button"
              aria-label={`Quitar el renglón ${i + 1}`}
              onClick={() =>
                onChange({
                  ...choice,
                  lines: choice.lines.filter((_, n) => n !== i),
                })
              }
            >
              <X size={18} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {choice.lines.length < MAX_PUBLIC_LINES && (
        <Button
          variant="outline"
          onClick={() =>
            onChange({
              ...choice,
              lines: [...choice.lines, { text: "", offsetMinutes: 0 }],
            })
          }
        >
          <Plus size={18} aria-hidden="true" /> Agregar un renglón
        </Button>
      )}
    </>
  );
}
