"use client";
import Link from "next/link";
import type { useFormFeedback } from "@/components/form-feedback";
import { PillPicker } from "@/components/pick/pill-picker";
import { Button } from "@/components/ui/button";
import type { BlankProposal } from "@/lib/new-meeting";

/** «¿Qué equipos participan?»: the teams of the new meeting. */
export function NewMeetingTeams({
  fieldError,
  pending,
  proposed,
  proposedTeams,
  setTeamIds,
  teamIds,
  teams,
  teamsFailed,
}: {
  fieldError: ReturnType<typeof useFormFeedback>["error"];
  pending: boolean;
  proposed: BlankProposal | null;
  /** The chosen teams are still the proposed ones. */
  proposedTeams: boolean;
  setTeamIds: (ids: string[]) => void;
  teamIds: string[];
  teams: { id: string; name: string }[];
  teamsFailed: boolean;
}) {
  return (
    <>
      {proposedTeams && <p className="muted">Los de «{proposed?.from}».</p>}
      <div className="field">
        {teams.length > 0 ? (
          <PillPicker
            legend="Equipos"
            legendClassName="sr-only"
            name="teamIds"
            options={teams}
            value={teamIds}
            onChange={setTeamIds}
            noMatch="Ningún equipo coincide."
            placeholder="Escribí un equipo"
            searchLabel="Sumar un equipo"
          />
        ) : teamsFailed ? (
          <small role="alert">
            No se pudieron cargar los equipos. Recargá la página para elegirlos
            antes de crear la reunión.
          </small>
        ) : (
          <small>
            Todavía no hay equipos activos. Creá el primero en Equipo.{" "}
            <Link
              href="/mi-area/equipo"
              target="_blank"
              rel="noopener noreferrer"
            >
              Crear un equipo
            </Link>
          </small>
        )}
        {fieldError("teamIds")}
      </div>
      {proposed && teamIds.length > 0 && (
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => setTeamIds([])}
        >
          Desmarcar todos
        </Button>
      )}
    </>
  );
}
