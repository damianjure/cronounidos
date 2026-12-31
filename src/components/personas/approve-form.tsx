"use client";
import { useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { KeepForm, type FormResult } from "@/components/keep-form";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import {
  describeRole,
  levelRoleKey,
  NO_ACCESS_CHOSEN,
  type AreaLevel,
} from "@/lib/area-roles";
import type { PersonMatch } from "@/lib/person-matches";
import { RoleDescriptionView } from "./role-description";

type Team = { id: string; name: string; area_key: string | null };
type Match = PersonMatch & { teamIds: string[] };
type Levels = Record<string, AreaLevel>;

/**
 * Lets an account in with one question: which team it serves in. It joins as
 * Integrante; everything rarer is under «Más opciones». When somebody already
 * in the directory looks like this account, that is asked first, and the yes
 * lets it in with the teams that person already has.
 */
export function ApproveForm({
  action,
  orgId,
  userId,
  entering,
  readmit = false,
  teams,
  levels: savedLevels,
  special,
  pastor,
  archivedRoles,
  people,
  linked,
  matches,
  children,
}: {
  action: (form: FormData) => Promise<FormResult | void>;
  orgId: string;
  userId: string;
  /** Not in yet: something has to be chosen before letting it in. */
  entering: boolean;
  /** It was refused or suspended, and comes back with what is chosen here. */
  readmit?: boolean;
  teams: Team[];
  /** Roles the account already has, archived teams included. */
  levels: Levels;
  special: string | null;
  pastor: boolean;
  /** Roles in archived teams: sent back so saving does not delete them. */
  archivedRoles: { id: string; name: string; level: string }[];
  people: { id: string; name: string }[];
  /** The directory person it is already linked to. */
  linked: string | null;
  matches: Match[];
  /** «Rechazar» or «Dejarla como está», right under «Aprobar». */
  children?: ReactNode;
}) {
  const form = useRef<HTMLFormElement>(null);
  const question = useRef<HTMLHeadingElement>(null);
  const [personId, setPersonId] = useState(linked ?? "");
  const [asking, setAsking] = useState(matches.length > 0);
  const saved: Levels = Object.fromEntries(
    teams
      .filter((t) => savedLevels[t.id])
      .map((t) => [t.id, savedLevels[t.id]]),
  );
  const [levels, setLevels] = useState(saved);
  const [isAdmin, setIsAdmin] = useState(special === "admin");
  const [isPastor, setIsPastor] = useState(pastor);
  const [missing, setMissing] = useState(false);
  const chosen = teams.filter((t) => levels[t.id]);
  const plain = chosen.filter(
    (t) => levelRoleKey(levels[t.id], t.area_key) === "member",
  );

  const toggle = (id: string) => {
    setMissing(false);
    setLevels(({ [id]: current, ...rest }) =>
      current ? rest : { ...rest, [id]: "collaborator" },
    );
  };
  const showTeams = () => {
    flushSync(() => setAsking(false));
    question.current?.focus();
  };
  // Each answer starts from what is saved: after a refused save, «No» must not
  // keep the person or the teams of the «Sí» before it.
  const rejectMatches = () => {
    setPersonId(linked ?? "");
    setLevels(saved);
    showTeams();
  };
  const teamsOf = (match: Match) =>
    teams.filter((t) => match.teamIds.includes(t.id));
  // One tap is enough when the teams are known and give no permissions; a
  // place in Coordinación does, so it is shown before approving.
  const oneTap = (match: Match) =>
    entering &&
    teamsOf(match).length > 0 &&
    teamsOf(match).every(
      (t) => levelRoleKey("collaborator", t.area_key) === "member",
    );
  const acceptMatch = (match: Match) => {
    flushSync(() => {
      setPersonId(match.id);
      setLevels({
        ...Object.fromEntries(
          teamsOf(match).map((t) => [t.id, "collaborator" as const]),
        ),
        ...saved,
      });
    });
    if (oneTap(match)) form.current?.requestSubmit();
    else showTeams();
  };

  return (
    <div className="approve-account">
      <KeepForm
        className="stack-compact"
        formRef={form}
        action={action}
        onSubmit={(event) => {
          if (!entering || chosen.length > 0 || isAdmin || isPastor) return;
          event.preventDefault();
          setMissing(true);
        }}
      >
        <input type="hidden" name="orgId" value={orgId} />
        <input type="hidden" name="userId" value={userId} />
        <input
          type="hidden"
          name="expected"
          value={JSON.stringify(savedLevels)}
        />
        <input type="hidden" name="expectedSpecial" value={special ?? ""} />
        {readmit && <input type="hidden" name="readmit" value="1" />}
        <input type="hidden" name="personId" value={personId} />
        {chosen.map((t) => (
          <input
            key={t.id}
            type="hidden"
            name={`area:${t.id}`}
            value={levels[t.id]}
          />
        ))}
        {archivedRoles.map((t) => (
          <input
            key={t.id}
            type="hidden"
            name={`area:${t.id}`}
            value={t.level}
          />
        ))}
        <input type="hidden" name="special" value={isAdmin ? "admin" : ""} />
        <input type="hidden" name="pastor" value={isPastor ? "on" : ""} />
        {asking ? (
          <>
            {matches.map((match) => {
              const names = teamsOf(match)
                .map((t) => t.name)
                .join(", ");
              return (
                <section
                  key={match.id}
                  className="stack-compact"
                  aria-label={match.name}
                >
                  <h3>
                    ¿Es {match.name}
                    {names && `, de ${names}`}?
                  </h3>
                  <p className="muted">
                    Ya está en el directorio con el mismo{" "}
                    {match.reason === "email" ? "correo" : "nombre"}.
                  </p>
                  {/* Locks while saving, as the submit button does. */}
                  <SubmitButton
                    type="button"
                    className="w-full"
                    onClick={() => acceptMatch(match)}
                  >
                    {oneTap(match) ? "Sí, aprobar" : "Sí, es la misma persona"}
                  </SubmitButton>
                </section>
              );
            })}
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={rejectMatches}
            >
              No, es otra persona
            </Button>
          </>
        ) : (
          <>
            <h3 id="approve-teams" ref={question} tabIndex={-1}>
              ¿En qué equipo sirve?
            </h3>
            {teams.length === 0 ? (
              <p className="muted">
                Todavía no hay equipos activos. Creá el primero en Personas y
                equipos.
              </p>
            ) : (
              <div
                className="filter-chips"
                role="group"
                aria-labelledby="approve-teams"
              >
                {teams.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={Boolean(levels[t.id])}
                    onClick={() => toggle(t.id)}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            )}
            {plain.length > 0 && (
              <p className="muted">
                {entering ? "Entra" : "Está"} como Integrante de{" "}
                {plain.map((t) => t.name).join(", ")}.
              </p>
            )}
            {chosen
              .filter((t) => !plain.includes(t))
              .map((t) => (
                <RoleDescriptionView
                  key={t.id}
                  description={describeRole(
                    levelRoleKey(levels[t.id], t.area_key),
                  )}
                />
              ))}
            {archivedRoles.length > 0 && (
              <p className="muted">
                Cargos en equipos archivados (se conservan al guardar):{" "}
                {archivedRoles
                  .map(
                    (t) =>
                      `${t.name} (${t.level === "responsible" ? "Responsable" : "Integrante"})`,
                  )
                  .join(", ")}
                .
              </p>
            )}
            {missing && (
              <p className="form-message error" role="alert">
                {NO_ACCESS_CHOSEN}
              </p>
            )}
            <SubmitButton className="w-full">
              {entering ? "Aprobar" : "Guardar acceso"}
            </SubmitButton>
          </>
        )}
      </KeepForm>
      {children}
      {/* Outside the form: its choices travel in the hidden fields above. */}
      {!asking && (
        <details className="personas-advanced">
          <summary>Más opciones</summary>
          {chosen.map((t) => (
            <label key={t.id} className="check-row">
              <input
                type="checkbox"
                checked={levels[t.id] === "responsible"}
                onChange={(e) => {
                  const level = e.target.checked
                    ? "responsible"
                    : "collaborator";
                  setLevels((now) => ({ ...now, [t.id]: level }));
                }}
              />
              {t.area_key === "program"
                ? "Coordinador de reunión"
                : `Responsable de ${t.name}`}
            </label>
          ))}
          <label className="check-row">
            <input
              type="checkbox"
              checked={isAdmin}
              onChange={(e) => {
                setMissing(false);
                setIsAdmin(e.target.checked);
              }}
            />
            Admin
          </label>
          {isAdmin && (
            <RoleDescriptionView description={describeRole("admin")} />
          )}
          <label className="check-row">
            <input
              type="checkbox"
              checked={isPastor}
              onChange={(e) => {
                setMissing(false);
                setIsPastor(e.target.checked);
              }}
            />
            Pastor
          </label>
          <label className="field">
            Unir con alguien ya cargado
            <select
              value={personId}
              onChange={(e) => setPersonId(e.target.value)}
            >
              {!linked && <option value="">Nadie: es una persona nueva</option>}
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </details>
      )}
    </div>
  );
}
