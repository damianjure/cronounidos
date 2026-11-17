"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { CircleCheck, CircleAlert, CircleMinus } from "lucide-react";
import { matrixSummary, type MatrixRow } from "@/lib/staffing/coverage";

type Meeting = { id: string; title: string; date: string };
const day = (date: string) =>
  new Intl.DateTimeFormat("es-AR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));

function CoverageBadge({ rows }: { rows: MatrixRow[] }) {
  const cell = matrixSummary(rows);
  const Icon =
    cell.color === "green"
      ? CircleCheck
      : cell.color === "gray"
        ? CircleMinus
        : CircleAlert;
  return (
    <span className="coverage-badge" data-coverage={cell.color}>
      <Icon size={15} aria-hidden="true" />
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

export function CoverageMatrix({
  meetings,
  rows,
}: {
  meetings: Meeting[];
  rows: MatrixRow[];
}) {
  const meetingSelectId = useId();
  const [meetingId, setMeetingId] = useState(meetings[0]?.id ?? "");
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
          aria-label="Cobertura por equipo, rol y reunión"
          tabIndex={0}
        >
          <table>
            <caption>
              Confirmados / posiciones requeridas · {meetings.length}{" "}
              reunión(es)
            </caption>
            <thead>
              <tr>
                <th scope="col">Equipo y rol</th>
                {meetings.map((m) => (
                  <th scope="col" key={m.id}>
                    <Link href={`/cronograma/${m.id}/ver`}>{m.title}</Link>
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
            onChange={(e) => setMeetingId(e.target.value)}
          >
            {meetings.map((m) => (
              <option key={m.id} value={m.id}>
                {day(m.date)} · {m.title}
              </option>
            ))}
          </select>
        </div>
        {selected && (
          <section
            className="panel coverage-meeting"
            aria-label="Cobertura de la reunión seleccionada"
            aria-live="polite"
          >
            <header>
              <h2>{selected.title}</h2>
              <p className="muted">{day(selected.date)}</p>
            </header>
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
            {!rows.some((r) => r.meetingId === selected.id) && (
              <p>Sin puestos requeridos.</p>
            )}
            <Link
              className="button button-outline"
              href={`/cronograma/${selected.id}/ver`}
            >
              Ver cronograma
            </Link>
          </section>
        )}
      </div>
      <details className="panel coverage-how">
        <summary>Cómo se calcula</summary>
        <div className="coverage-legend" aria-label="Referencias de cobertura">
          <span className="coverage-badge" data-coverage="red">
            Menos de 60%
          </span>
          <span className="coverage-badge" data-coverage="yellow">
            60–89% o falta crítico
          </span>
          <span className="coverage-badge" data-coverage="green">
            ≥90% y críticos confirmados
          </span>
          <span className="coverage-badge" data-coverage="gray">
            Sin requeridos
          </span>
        </div>
        <p className="muted">
          Los opcionales no cuentan en el denominador. Un crítico pendiente
          impide el verde, aunque el porcentaje sea alto. No se muestran nombres
          ni notas privadas.
        </p>
      </details>
    </>
  );
}
