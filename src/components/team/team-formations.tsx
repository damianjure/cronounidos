import { ConfirmForm } from "@/components/confirm-form";
import { KeepForm } from "@/components/keep-form";
import { SubmitButton } from "@/components/submit-button";
import {
  MAX_FORMATION_MEMBERS,
  MAX_FORMATION_NAME,
  type FormationCandidate,
  type TeamFormation,
} from "@/lib/formations";
import {
  deleteFormation,
  saveFormation,
} from "@/app/(interno)/mi-area/equipo/actions";

/**
 * Plan 6.1 (DECISIONS 25/11/2026): en «Mi equipo» el Responsable guarda
 * formaciones con nombre y personas con su función (por ejemplo «Banda
 * completa»). Una formación no asigna: con ella se consulta disponibilidad.
 */
export function TeamFormations({
  team,
  teamName,
  candidates,
  formations,
}: {
  team: string;
  teamName: string;
  candidates: FormationCandidate[];
  formations: TeamFormation[];
}) {
  const people = candidates.filter((person) => person.roles.length > 0);
  return (
    <section className="panel" aria-labelledby="formations-title">
      <h2 id="formations-title">Formaciones</h2>
      {people.length === 0 && (
        <p className="muted">
          Para guardar una formación, {teamName} necesita personas con al menos
          una función.
        </p>
      )}
      {formations.length === 0 ? (
        <p className="muted">Todavía no guardaste ninguna formación.</p>
      ) : (
        <ul className="member-list">
          {formations.map((formation) => (
            <li key={formation.id}>
              <h3>{formation.name}</h3>
              {formation.members.length === 0 ? (
                <p className="muted">
                  Sin personas: sumalas antes de consultarla.
                </p>
              ) : (
                <ul>
                  {formation.members.map((member) => (
                    <li key={member.personId}>
                      {member.name} ·{" "}
                      <span className="st st-wrap">{member.roleName}</span>
                    </li>
                  ))}
                </ul>
              )}
              {people.length > 0 && (
                <details>
                  <summary>Editar {formation.name}</summary>
                  <FormationForm
                    team={team}
                    candidates={people}
                    formation={formation}
                  />
                </details>
              )}
              <ConfirmForm
                action={deleteFormation}
                confirm={{
                  title: `¿Quitar la formación «${formation.name}»?`,
                  description:
                    "Se borra la lista de personas y sus funciones. No cambia ninguna asignación ni consulta ya enviada.",
                  confirmLabel: "Quitar la formación",
                  destructive: true,
                }}
              >
                <input type="hidden" name="team" value={team} />
                <input type="hidden" name="formation" value={formation.id} />
                <SubmitButton variant="danger">
                  Quitar la formación
                </SubmitButton>
              </ConfirmForm>
            </li>
          ))}
        </ul>
      )}
      {people.length > 0 && (
        <details open={formations.length === 0}>
          <summary>Nueva formación</summary>
          <FormationForm team={team} candidates={people} formation={null} />
        </details>
      )}
      <details className="page-help">
        <summary>Cómo funciona</summary>
        <dl className="facts">
          <dt>Formación</dt>
          <dd>
            Un nombre y las personas que la integran, cada una con su función.
          </dd>
          <dt>Consultar</dt>
          <dd>
            Al preparar una reunión, en la pestaña Disponibilidad, «Consultar a
            esta formación» le manda la consulta a cada persona con su función.
            Si dice que puede, queda asignada. La formación sola no asigna a
            nadie.
          </dd>
        </dl>
      </details>
    </section>
  );
}

function FormationForm({
  team,
  candidates,
  formation,
}: {
  team: string;
  candidates: FormationCandidate[];
  formation: TeamFormation | null;
}) {
  const chosen = new Map(
    (formation?.members ?? []).map((member) => [
      member.personId,
      member.roleId,
    ]),
  );
  return (
    <KeepForm action={saveFormation} className="formation-form">
      <input type="hidden" name="team" value={team} />
      {formation && (
        <input type="hidden" name="formation" value={formation.id} />
      )}
      <label className="field">
        Nombre de la formación
        <input
          name="name"
          required
          maxLength={MAX_FORMATION_NAME}
          defaultValue={formation?.name ?? ""}
          placeholder="Por ejemplo: Banda completa"
        />
      </label>
      <fieldset className="field">
        <legend>Personas y su función</legend>
        <p className="muted">
          Hasta {MAX_FORMATION_MEMBERS} personas. Solo entran las que marcás.
        </p>
        {candidates.map((person) => {
          const role = chosen.get(person.id);
          return (
            <div key={person.id} className="check-row">
              <label>
                <input
                  type="checkbox"
                  name={`miembro-${person.id}`}
                  defaultChecked={role !== undefined}
                />{" "}
                {person.name}
              </label>{" "}
              <label>
                <span className="visually-hidden">
                  Función de {person.name}
                </span>
                <select
                  name={`fn-${person.id}`}
                  defaultValue={
                    (role ??
                      person.roles.find((r) => r.primary)?.id ??
                      person.roles[0].id) as string
                  }
                >
                  {person.roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                      {r.primary ? " (principal)" : ""}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          );
        })}
      </fieldset>
      <SubmitButton>
        {formation ? "Guardar formación" : "Crear formación"}
      </SubmitButton>
    </KeepForm>
  );
}
