"use client";

import { TapList, TapRow } from "@/components/tap-row";
import Link from "next/link";
import { useId, useState } from "react";
import { CircleCheck, CircleAlert, CircleMinus } from "lucide-react";
import { StatusPill } from "@/components/status-pill";
import {
  matrixSummary,
  meetingCoverageState,
  selectedMeetingId,
  type MatrixRow,
} from "@/lib/staffing/coverage";

type Meeting = { id: string; title: string; date: string };
const day = (date: string) =>
  new Intl.DateTimeFormat("es-AR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));

const TONE = {
  red: "bad",
  yellow: "warn",
  green: "ok",
  gray: "neutral",
} as const;

function CoverageBadge({ rows }: { rows: MatrixRow[] }) {
  const cell = matrixSummary(rows);
  const Icon =
    cell.color === "green"
      ? CircleCheck
      : cell.color === "gray"
        ? CircleMinus
        : CircleAlert;
  return (
    <span className="st" data-tone={TONE[cell.color]}>
      <Icon size={16} aria-hidden="true" />
      {cell.label}
    </span>
  );
}

// Compact desktop cell: a colored circle with the count; the full text stays for readers.
function CoverageDot({ rows }: { rows: MatrixRow[] }) {
  const cell = matrixSummary(rows);
  return (
    <span className="coverage-dot" data-coverage={cell.color}>
      <span aria-hidden="true">
        {cell.total ? `${cell.confirmed}/${cell.total}` : "—"}
      </span>
      <span className="visually-hidden">{cell.label}</span>
    </span>
  );
}

function MeetingState({ rows }: { rows: MatrixRow[] }) {
  const state = meetingCoverageState(rows);
  if (state.kind === "none") return <span className="st">Sin puestos</span>;
  return state.kind === "complete" ? (
    <StatusPill tone="ok" icon="check">
      Completo
    </StatusPill>
  ) : (
    <StatusPill tone="warn" icon="alert">
      {state.missing === 1 ? "Falta 1" : `Faltan ${state.missing}`}
    </StatusPill>
  );
}

export function CoverageMatrix({
  meetings,
  rows,
  today = "",
  wanted,
}: {
  meetings: Meeting[];
  rows: MatrixRow[];
  /** ISO date: the screen opens on the first meeting from this day on. */
  today?: string;
  /** `?reunion=`: the one chosen before, kept on reload and on return. */
  wanted?: string;
}) {
  const meetingSelectId = useId();
  const [meetingId, setMeetingId] = useState(() =>
    selectedMeetingId(meetings, today, wanted),
  );
  // The choice lives in the address, without adding a step to the history.
  const choose = (id: string) => {
    setMeetingId(id);
    const url = new URL(window.location.href);
    url.searchParams.set("reunion", id);
    window.history.replaceState(window.history.state, "", url);
  };
  const selected = meetings.find((m) => m.id === meetingId) ?? meetings[0];
  // Index once; rendering a large monthly grid must not rescan every assignment per cell.
  const cells = new Map<string, MatrixRow[]>();
  const roleMap = new Map<string, MatrixRow>();
  for (const row of rows) {
    const roleKey = `${row.teamId}:${row.roleId}`;
    roleMap.set(roleKey, row);
    const cellKey = `${row.meetingId}:${roleKey}`;
    const group = cells.get(cellKey) ?? [];
    group.push(row);
    cells.set(cellKey, group);
  }
  const roles = [...roleMap.entries()].sort(
    ([, a], [, b]) =>
      a.teamName.localeCompare(b.teamName, "es") ||
      a.roleName.localeCompare(b.roleName, "es"),
  );
  if (!meetings.length)
    return <p className="panel empty">No hay reuniones en este mes.</p>;
  return (
    <>
      {!roles.length && (
        <p className="notice">
          No hay puestos configurados en estas reuniones. La cobertura permanece
          gris.
        </p>
      )}
      {!!roles.length && (
        <div
          className="coverage-desktop coverage-table-scroll"
          role="region"
          aria-label="Cobertura por equipo, puesto y reunión"
          tabIndex={0}
        >
          <table>
            <caption>
              <span>
                Confirmados / posiciones requeridas · {meetings.length}{" "}
                {meetings.length === 1 ? "reunión" : "reuniones"}
              </span>
            </caption>
            <thead>
              <tr>
                <th scope="col">Equipo y puesto</th>
                {meetings.map((m) => (
                  <th scope="col" key={m.id}>
                    <Link href={`/cronograma/${m.id}/personas?volver=puestos`}>
                      {m.title}
                    </Link>
                    <span className="coverage-date">{day(m.date)}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {roles.map(([key, r]) => (
                <tr key={key}>
                  <th scope="row">
                    <strong>{r.teamName}</strong>
                    <span className="coverage-date">{r.roleName}</span>
                  </th>
                  {meetings.map((m) => (
                    <td key={m.id}>
                      <CoverageDot rows={cells.get(`${m.id}:${key}`) ?? []} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Total de la reunión</th>
                {meetings.map((m) => (
                  <td key={m.id}>
                    <CoverageDot
                      rows={rows.filter((r) => r.meetingId === m.id)}
                    />
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <div className="coverage-mobile">
        <div className="field">
          <label htmlFor={meetingSelectId}>Reunión</label>
          <select
            id={meetingSelectId}
            value={selected?.id ?? ""}
            onChange={(e) => choose(e.target.value)}
          >
            {meetings.map((m) => (
              <option key={m.id} value={m.id}>
                {day(m.date)} · {m.title}
              </option>
            ))}
          </select>
        </div>
        {selected && !rows.some((r) => r.meetingId === selected.id) && (
          <section
            className="coverage-empty"
            aria-label="Cobertura de la reunión seleccionada"
            aria-live="polite"
          >
            <TapList>
              <TapRow
                href={`/cronograma/${selected.id}/personas?volver=puestos`}
                title="Sin puestos"
                detail="Abrir reunión"
              />
            </TapList>
          </section>
        )}
        {selected && rows.some((r) => r.meetingId === selected.id) && (
          <section
            className="panel coverage-meeting"
            aria-label="Cobertura de la reunión seleccionada"
            aria-live="polite"
          >
            <MeetingState
              rows={rows.filter((r) => r.meetingId === selected.id)}
            />
            <ul className="coverage-role-list">
              {roles.map(([key, r]) => {
                const matching = cells.get(`${selected.id}:${key}`) ?? [];
                if (!matching.length) return null;
                const priority = matching.some((x) => x.priority === "critical")
                  ? "Crítico"
                  : matching.some((x) => x.priority === "required")
                    ? "Requerido"
                    : "Opcional";
                return (
                  <li key={key}>
                    <div>
                      <strong>
                        {r.teamName} · {r.roleName}
                      </strong>
                      <span className="coverage-date">{priority}</span>
                    </div>
                    <CoverageBadge rows={matching} />
                  </li>
                );
              })}
            </ul>
            <Link
              className="button button-outline"
              href={`/cronograma/${selected.id}/personas?volver=puestos`}
            >
              Abrir reunión
            </Link>
          </section>
        )}
      </div>
      <details className="panel page-help coverage-how">
        <summary>Cómo funciona</summary>
        <div className="coverage-legend" aria-label="Referencias de cobertura">
          <span className="st" data-tone="bad">
            Menos de 60%
          </span>
          <span className="st" data-tone="warn">
            60–89% o falta crítico
          </span>
          <span className="st" data-tone="ok">
            ≥90% y críticos confirmados
          </span>
          <span className="st" data-tone="neutral">
            Sin requeridos
          </span>
        </div>
        <p className="muted">
          Los puestos opcionales no cuentan. Si falta confirmar uno crítico,
          nunca se ve en verde.
        </p>
      </details>
    </>
  );
}
