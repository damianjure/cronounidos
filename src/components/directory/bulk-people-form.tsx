"use client";

import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { createPeople } from "@/app/(interno)/personas/cargar/actions";
import { MAX_BULK_PEOPLE, parsePeopleLines } from "@/lib/bulk-people";

export function BulkPeopleForm({
  teams,
  roles,
  existing,
}: {
  teams: { id: string; name: string }[];
  roles: { id: string; name: string; teamId: string }[];
  existing: string[];
}) {
  const [text, setText] = useState("");
  const [teamId, setTeamId] = useState("");
  const [roleIds, setRoleIds] = useState<string[]>([]);
  // One request id per written line: retrying, even after going back to the
  // list, never creates the same person twice.
  const ids = useRef(new Map<string, string>());
  const [review, setReview] = useState<
    | (ReturnType<typeof parsePeopleLines>[number] & { requestId: string })[]
    | null
  >(null);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const teamRoles = roles.filter((r) => r.teamId === teamId);
  const ready = (review ?? []).filter((r) => !r.problem);
  const where = [
    teams.find((t) => t.id === teamId)?.name,
    ...teamRoles.filter((r) => roleIds.includes(r.id)).map((r) => r.name),
  ]
    .filter(Boolean)
    .join(", ");

  const check = () => {
    const rows = parsePeopleLines(text, existing);
    if (!rows.length) return setMessage("Escribí al menos una persona.");
    if (rows.length > MAX_BULK_PEOPLE)
      return setMessage(`Hasta ${MAX_BULK_PEOPLE} personas por vez.`);
    setMessage("");
    setReview(
      rows.map((r) => {
        const requestId = ids.current.get(r.line) ?? crypto.randomUUID();
        ids.current.set(r.line, requestId);
        return { ...r, requestId };
      }),
    );
  };
  const save = () =>
    start(async () => {
      try {
        const result = await createPeople({
          teamId: teamId || null,
          roleIds,
          people: ready.map(({ requestId, firstName, lastName }) => ({
            requestId,
            firstName,
            lastName,
          })),
        });
        setMessage(result.message);
        if (!result.failed.length && result.created) {
          ids.current.clear();
          setText("");
          setReview(null);
        }
      } catch {
        setMessage(
          "No pudimos confirmar la carga. Reintentá sin salir de esta pantalla.",
        );
      }
    });

  return (
    <div className="field-grid">
      {review ? (
        <>
          <section className="panel">
            <h2>
              Entran {ready.length}
              {where && ` · ${where}`}
            </h2>
            <ul className="member-list">
              {review.map((r) => (
                <li key={r.requestId} className="first-meeting-step">
                  <span>
                    {r.line}
                    {r.problem && <small className="muted">{r.problem}</small>}
                  </span>
                  {r.problem && <span className="pill">No entra</span>}
                </li>
              ))}
            </ul>
          </section>
          <p className="muted">No se envía ninguna invitación.</p>
          <Button onClick={save} disabled={pending || !ready.length}>
            {pending
              ? "Cargando…"
              : ready.length === 1
                ? "Cargar 1 persona"
                : `Cargar ${ready.length} personas`}
          </Button>
          <Button
            variant="ghost"
            onClick={() => setReview(null)}
            disabled={pending}
          >
            Volver a la lista
          </Button>
        </>
      ) : (
        <>
          <div className="panel field-grid">
            <label className="field">
              Una por línea: nombre y apellido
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
                            on
                              ? ids.filter((id) => id !== r.id)
                              : [...ids, r.id],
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
        </>
      )}
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
