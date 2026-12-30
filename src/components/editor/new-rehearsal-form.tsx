"use client";
import { keepOnFailure } from "@/lib/keep-on-failure";
import { useActionState, useState } from "react";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { useFormFeedback } from "@/components/form-feedback";
import { PillPicker } from "@/components/pick/pill-picker";
import { WarningChoice } from "@/components/editor/creation-notices";
import { createTeamRehearsal } from "@/lib/rehearsal-actions";
import { Button } from "@/components/ui/button";
import { DEFAULT_TIMEZONE } from "@/lib/editor/model";
import { rehearsalTitle } from "@/lib/rehearsal";
import {
  blockedText,
  sendableLabel,
  type SendableTeam,
} from "@/lib/team-reach";

/**
 * Plan 4.3 (DECISIONS 25/11/2026, «Ensayos unificados con la reunión»): el
 * Responsable crea la reunión de su equipo desde acá, sin el paso «¿Desde
 * dónde?» ni numeración (DECISIONS 04/12/2026). El ensayo es una reunión con `owner_team_id` (11/11) y
 * los equipos elegidos reciben la invitación de «Personas».
 */
export function NewRehearsalForm({
  teams,
  invitable = [],
  invitableFailed = false,
  defaultDate,
}: {
  /** Teams the person leads: the owner of the meeting. */
  teams: { id: string; name: string }[];
  invitable?: SendableTeam[];
  invitableFailed?: boolean;
  defaultDate?: string;
}) {
  const [state, action, pending] = useActionState(
    keepOnFailure(createTeamRehearsal),
    {
      message: "",
    },
  );
  const { ref: formRef, attrs, error: fieldError } = useFormFeedback(state);
  const [teamId, setTeamId] = useState(teams[0]?.id ?? "");
  const others = invitable.filter((team) => team.id !== teamId);
  const ownerName = teams.find((t) => t.id === teamId)?.name ?? "mi equipo";
  const [title, setTitle] = useState(rehearsalTitle(ownerName));
  const [invitees, setInvitees] = useState<string[]>([]);
  const unreachable = others.filter(
    (team) => team.blocked && invitees.includes(team.id),
  );
  const [date, setDate] = useState(defaultDate ?? "");
  const [time, setTime] = useState("20:00");
  // El nombre propuesto sigue al equipo mientras nadie lo escriba a mano.
  function chooseTeam(id: string) {
    const previous = rehearsalTitle(ownerName);
    const nextName = teams.find((t) => t.id === id)?.name ?? "mi equipo";
    setTeamId(id);
    if (title === previous) setTitle(rehearsalTitle(nextName));
    setInvitees((ids) => ids.filter((value) => value !== id));
  }
  return (
    <section className="panel auth-form" aria-label="Reunión de mi equipo">
      <p className="meta-line muted">Armá una reunión para tu equipo.</p>
      <form
        action={action}
        ref={formRef}
        // React resets the form after the action: the selects would fall back to
        // «Sin…» on screen and the next submit would send them empty.
        onReset={(e) => e.preventDefault()}
      >
        <RequiredLegend />
        {teams.length > 1 ? (
          <label className="field">
            Equipo
            <select
              aria-label="Equipo"
              name="teamId"
              value={teamId}
              disabled={pending}
              {...attrs("teamId")}
              onChange={(e) => chooseTeam(e.target.value)}
            >
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
            {fieldError("teamId")}
          </label>
        ) : (
          <input type="hidden" name="teamId" value={teamId} />
        )}
        <fieldset className="field">
          <legend>¿Cuándo?</legend>
          <label className="field">
            <RequiredLabel>Fecha</RequiredLabel>
            <input
              type="date"
              {...attrs("date")}
              name="date"
              aria-label="Fecha"
              aria-describedby="rehearsal-date-hint"
              value={date}
              disabled={pending}
              onChange={(e) => setDate(e.target.value)}
              required
            />
            <span id="rehearsal-date-hint" className="muted">
              Formato día/mes/año.
            </span>
            {fieldError("date")}
          </label>
          <label className="field">
            <RequiredLabel>Hora de inicio</RequiredLabel>
            <input
              type="time"
              name="startLocalTime"
              aria-label="Hora de inicio"
              value={time}
              disabled={pending}
              {...attrs("startLocalTime")}
              onChange={(e) => setTime(e.target.value)}
              required
            />
            {fieldError("startLocalTime")}
          </label>
        </fieldset>
        <div className="field">
          {!invitableFailed && others.length > 0 ? (
            <>
              <PillPicker
                legend="¿A quién invitás?"
                legendClassName=""
                name="inviteTeamIds"
                options={others.map((team) => ({
                  id: team.id,
                  name: sendableLabel(team),
                }))}
                value={invitees}
                onChange={setInvitees}
                noMatch="Ningún equipo coincide."
                placeholder="Escribí un equipo"
                searchLabel="Sumar un equipo"
              />
              <small>Cada equipo elegido recibe una invitación.</small>
              {unreachable.map((team) => (
                <p key={team.id} className="form-message error" role="alert">
                  {blockedText(team, "la invitación")}
                </p>
              ))}
            </>
          ) : (
            <fieldset className="field">
              <legend>¿A quién invitás?</legend>
              {invitableFailed ? (
                <small role="alert">
                  No se pudieron cargar los equipos. Los podés invitar después,
                  desde «Personas».
                </small>
              ) : (
                <small>No hay otros equipos para invitar.</small>
              )}
            </fieldset>
          )}
          {fieldError("inviteTeamIds")}
        </div>
        <label className="field">
          <RequiredLabel>Título</RequiredLabel>
          <input
            aria-label="Título"
            name="title"
            value={title}
            disabled={pending}
            {...attrs("title")}
            onChange={(e) => setTitle(e.target.value)}
            required
            maxLength={200}
          />
          {fieldError("title")}
        </label>
        <input type="hidden" name="timezone" value={DEFAULT_TIMEZONE} />
        {state.message && (
          <p className="form-message error" role="alert" tabIndex={-1}>
            {state.message}
          </p>
        )}
        <WarningChoice fieldErrors={state.fieldErrors} pending={pending} />
        <Button disabled={pending || unreachable.length > 0}>
          {pending ? "Creando…" : "Crear reunión de equipo"}
        </Button>
      </form>
      <details className="page-help">
        <summary>Cómo funciona</summary>
        <dl className="facts">
          <dt>Quién la ve</dt>
          <dd>
            Tu equipo y los que acepten la invitación. No tiene enlace público.
          </dd>
          <dt>Invitaciones</dt>
          <dd>
            El Responsable de cada equipo la acepta o rechaza desde Inicio.
          </dd>
          <dt>Después de crearla</dt>
          <dd>La editás en la reunión, en modo simple.</dd>
        </dl>
      </details>
    </section>
  );
}
