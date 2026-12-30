"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  addExistingPerson,
  createPeople,
} from "@/app/(interno)/personas/cargar/actions";
import {
  applyResults,
  buildRows,
  checkRows,
  editRow,
  fullName,
  isReady,
  markSent,
  MAX_BULK_PEOPLE,
  needsReview,
  saveSummary,
  type BulkPerson,
  type BulkRow,
  type CheckedRow,
} from "@/lib/bulk-people";

type Notice = { title: string; detail?: string };

const count = (n: number) => (n === 1 ? "1 persona" : `${n} personas`);

export function BulkPeopleForm({
  teams,
  roles,
  existing,
  emails,
  invitable,
}: {
  teams: { id: string; name: string }[];
  roles: { id: string; name: string; teamId: string }[];
  existing: BulkPerson[];
  /** This account may store emails. */
  emails: boolean;
  /** Teams whose people can be invited next, without asking anybody. */
  invitable: string[];
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [teamId, setTeamId] = useState("");
  const [roleIds, setRoleIds] = useState<string[]>([]);
  const [rows, setRows] = useState<BulkRow[]>([]);
  const [reviewing, setReviewing] = useState(false);
  // Once something was sent, the rows are the truth: rewriting a line would
  // give it a new retry key and could create the same person twice.
  const [sent, setSent] = useState(false);
  // People confirmed here, in case the page has not refreshed yet.
  const [loaded, setLoaded] = useState<BulkPerson[]>([]);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pending, start] = useTransition();
  const teamRoles = roles.filter((r) => r.teamId === teamId);
  const team = teams.find((t) => t.id === teamId)?.name;
  const chosenRoles = teamRoles
    .filter((r) => roleIds.includes(r.id))
    .map((r) => r.name);
  const where = [team, ...chosenRoles].filter(Boolean).join(" · ");

  const checked = checkRows(rows, [...existing, ...loaded]);
  const review = checked.filter(needsReview);
  const ready = checked.filter(isReady);

  const check = () => {
    const next = buildRows(text, [...existing, ...loaded], rows, () =>
      crypto.randomUUID(),
    );
    if (!next.length)
      return setNotice({ title: "Escribí al menos una persona." });
    if (!emails && next.some((r) => r.email))
      return setNotice({
        title: "Escribí solo nombre y apellido: los correos los carga Admin.",
      });
    if (next.length > MAX_BULK_PEOPLE)
      return setNotice({
        title: `Hasta ${MAX_BULK_PEOPLE} personas por vez.`,
      });
    setNotice(null);
    setRows(next);
    setReviewing(true);
  };

  /** Closes the review when the last row is gone. */
  const keep = (next: BulkRow[]) => {
    setRows(next);
    if (!next.length) {
      setReviewing(false);
      setSent(false);
      setText("");
    }
  };
  const change = (key: string, patch: Partial<BulkRow>) =>
    setRows((all) => all.map((r) => (r.key === key ? editRow(r, patch) : r)));
  const remove = (key: string) => {
    keep(rows.filter((r) => r.key !== key));
    setText((value) => {
      const lines = value.split("\n");
      const line = rows.find((r) => r.key === key)?.line;
      const at = lines.findIndex((l) => l.trim().replace(/\s+/g, " ") === line);
      if (at >= 0) lines.splice(at, 1);
      return lines.join("\n");
    });
  };

  const save = () =>
    start(async () => {
      setNotice(null);
      setSent(true);
      const keys = ready.map((r) => r.key);
      const marked = markSent(rows, keys);
      setRows(marked);
      try {
        const { results, message } = await createPeople({
          teamId: teamId || null,
          roleIds,
          people: ready.map((r) => ({
            requestId: r.key,
            firstName: r.firstName.trim(),
            lastName: r.lastName.trim(),
            email: r.email.trim(),
          })),
        });
        if (!results.length) return setNotice({ title: message });
        const saved = results.filter((r) => r.status === "saved");
        setLoaded((all) => [
          ...all,
          ...saved.map((s) => ({
            id: s.personId!,
            name: fullName(ready.find((r) => r.key === s.requestId)!),
          })),
        ]);
        const next = applyResults(marked, results);
        // Everybody is in: the next step is inviting them.
        if (!next.length && saved.length && invitable.includes(teamId))
          return router.push(
            `/personas/invitar?equipo=${teamId}&cargadas=${loaded.length + saved.length}`,
          );
        setNotice(saveSummary(saved.length, next.length));
        keep(next);
      } catch {
        setNotice({
          title:
            "No pudimos confirmar la carga. Reintentá sin salir de esta pantalla.",
        });
      }
    });

  const use = (row: CheckedRow, person: BulkPerson) =>
    start(async () => {
      setNotice(null);
      let already = false;
      if (teamId) {
        try {
          const result = await addExistingPerson({
            teamId,
            personId: person.id,
          });
          if (!result.ok)
            return change(row.key, { outcome: "notAdded", other: row.other });
          already = result.already;
        } catch {
          return change(row.key, { outcome: "notAdded", other: row.other });
        }
      }
      setNotice({
        title: !teamId
          ? `${person.name} ya estaba cargada. No se creó otra.`
          : already
            ? `${person.name} ya estaba en ${team}.`
            : `${person.name} se sumó a ${team}.`,
      });
      remove(row.key);
    });

  const announcement = (
    <div role="status" className="bulk-status">
      {notice && (
        <div className="notice">
          <strong>{notice.title}</strong>
          {notice.detail && <p>{notice.detail}</p>}
        </div>
      )}
    </div>
  );

  if (!reviewing)
    return (
      <div className="field-grid">
        {announcement}
        <div className="panel field-grid">
          <label className="field">
            {emails
              ? "Una por línea: nombre, apellido y correo (opcional)"
              : "Una por línea: nombre y apellido"}
            <textarea
              rows={8}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <label className="field">
            Equipo (opcional)
            <select
              value={teamId}
              onChange={(e) => {
                setTeamId(e.target.value);
                setRoleIds([]);
              }}
            >
              <option value="">Sin equipo</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          {teamRoles.length > 0 && (
            <fieldset className="field">
              <legend>Qué hacen (opcional)</legend>
              <div className="filter-chips">
                {teamRoles.map((r) => {
                  const on = roleIds.includes(r.id);
                  return (
                    <button
                      type="button"
                      key={r.id}
                      aria-pressed={on}
                      onClick={() =>
                        setRoleIds((ids) =>
                          on ? ids.filter((id) => id !== r.id) : [...ids, r.id],
                        )
                      }
                    >
                      {on ? "✓ " : ""}
                      {r.name}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}
        </div>
        <Button onClick={check}>Revisar</Button>
      </div>
    );

  return (
    <div className="bulk-review">
      {where && <p className="muted">{where}</p>}
      {announcement}
      {review.length > 0 && (
        <section aria-labelledby="bulk-to-check">
          <h2 id="bulk-to-check" className="bulk-heading">
            Para revisar{" "}
            <span>
              {sent ? review.length : `${review.length} de ${rows.length}`}
            </span>
          </h2>
          <ul>
            {review.map((row) => (
              <ReviewRow
                key={row.key}
                row={row}
                team={team}
                withRoles={chosenRoles.length > 0}
                disabled={pending}
                onChange={(patch) => change(row.key, patch)}
                onUse={(person) => use(row, person)}
                onRemove={() => remove(row.key)}
              />
            ))}
          </ul>
        </section>
      )}
      {ready.length > 0 && (
        <details className="panel bulk-ready">
          <summary>
            <span>Listas para cargar</span>
            <span className="muted">{count(ready.length)}</span>
          </summary>
          <ul className="member-list">
            {ready.map((r) => (
              <li key={r.key}>
                {fullName(r)}
                {r.email && <small className="muted">{r.email}</small>}
              </li>
            ))}
          </ul>
        </details>
      )}
      {ready.length > 0 && (
        <>
          <p className="muted">No se envía ninguna invitación.</p>
          <Button onClick={save} disabled={pending}>
            {pending ? "Cargando…" : `Cargar ${count(ready.length)}`}
          </Button>
        </>
      )}
      {!sent && (
        <Button
          variant="ghost"
          onClick={() => setReviewing(false)}
          disabled={pending}
        >
          Volver a la lista
        </Button>
      )}
    </div>
  );
}

function ReviewRow({
  row,
  team,
  withRoles,
  disabled,
  onChange,
  onUse,
  onRemove,
}: {
  row: CheckedRow;
  team: string | undefined;
  withRoles: boolean;
  disabled: boolean;
  onChange: (patch: Partial<BulkRow>) => void;
  onUse: (person: BulkPerson) => void;
  onRemove: () => void;
}) {
  const changed = row.outcome === "changed";
  const duplicated =
    row.problem === "Ya está cargado" || row.problem === "Repetido";
  const [match, ...more] = row.matches;
  const status = changed
    ? "Ya se había cargado con otros datos. Revisala en Personas."
    : row.problem === "Ya está cargado"
      ? more.length
        ? `Hay ${row.matches.length} personas con ese nombre en Personas`
        : "Ya está cargada en Personas"
      : row.problem === "Repetido"
        ? "Está repetida en la lista"
        : (row.problem ??
          (row.outcome === "failed"
            ? "No se pudo cargar"
            : row.outcome === "notAdded"
              ? "No se pudo sumar al equipo"
              : "Se carga así si no lo cambiás"));
  const bad = changed || row.problem !== null || row.outcome !== undefined;
  const badEmail =
    row.problem === "Correo inválido" || row.problem === "Correo repetido";
  const statusId = `bulk-status-${row.key}`;
  const invalid = {
    firstName:
      row.problem === "Falta el nombre" ||
      (row.problem === "Muy largo" && row.firstName.trim().length > 100),
    lastName:
      row.problem === "Falta el apellido" ||
      (row.problem === "Muy largo" && row.lastName.trim().length > 100),
  };

  return (
    <li className="panel bulk-card">
      <strong>{fullName(row)}</strong>
      <p id={statusId} className={bad ? "field-error" : "muted"}>
        {status}
      </p>
      {!changed && (
        <div className="bulk-names">
          {(["firstName", "lastName"] as const).map((name) => (
            <label className="field" key={name}>
              {name === "firstName" ? "Nombre" : "Apellido"}
              <input
                value={row[name]}
                disabled={disabled}
                autoComplete="off"
                aria-invalid={invalid[name] || undefined}
                aria-describedby={statusId}
                onChange={(e) => onChange({ [name]: e.target.value })}
              />
            </label>
          ))}
          {/* Tied to the line, not to the value: erasing it keeps the field. */}
          {row.line.includes("@") && (
            <label className="field">
              Correo (opcional)
              <input
                type="email"
                value={row.email}
                disabled={disabled}
                autoComplete="off"
                aria-invalid={badEmail || undefined}
                aria-describedby={statusId}
                onChange={(e) => onChange({ email: e.target.value })}
              />
            </label>
          )}
        </div>
      )}
      {row.problem === "Ya está cargado" && !more.length && team && (
        <p className="muted">
          «Usar esta» la suma a {team}
          {withRoles ? ", sin funciones" : ""}.
        </p>
      )}
      <div className="bulk-actions">
        {!changed && duplicated && (
          <>
            {match && !more.length && (
              <Button
                variant="outline"
                disabled={disabled}
                onClick={() => onUse(match)}
              >
                Usar esta
              </Button>
            )}
            <Button
              variant="outline"
              disabled={disabled}
              onClick={() => onChange({ other: true, outcome: undefined })}
            >
              Es otra
            </Button>
          </>
        )}
        <Button variant="text" disabled={disabled} onClick={onRemove}>
          Quitar
        </Button>
      </div>
    </li>
  );
}
