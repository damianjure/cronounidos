import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/ui/field";
import { meetingDayLabel } from "@/lib/staffing/assign-list";
import type { PositionsBoard } from "@/lib/staffing/board";
import type { TeamCoordination } from "@/lib/staffing/coordination";
import { staffPosition } from "@/lib/staffing-actions";
import { AssignPicker } from "./assign-picker";
import { BackField, type Back } from "./personas-back";

/** The assignment sheet of one post, shared by «Personas» and «Equipo». */
export function PositionAssign({
  id,
  board,
  team,
  position: p,
  back,
  backTeam,
  published,
  coordination,
}: {
  id: string;
  board: PositionsBoard;
  team: PositionsBoard["view"]["teams"][number];
  position: PositionsBoard["view"]["teams"][number]["positions"][number];
  back?: Back;
  /** With back «equipo», the team the screen was showing. */
  backTeam?: string;
  published?: boolean;
  coordination?: TeamCoordination;
}) {
  const { view, assignGroups, nobodyAsked, day } = board;
  // A draft notifies nobody, so it marks nobody either.
  const noAccount = published ? board.withoutAccount(team.id) : null;
  const groups = assignGroups(team.id, p.id).map((group) => ({
    ...group,
    people: group.people.map((person) =>
      noAccount?.has(person.id)
        ? {
            ...person,
            detail: [
              person.detail,
              noAccount.get(person.id),
              "Sin cuenta: avisale vos",
            ]
              .filter(Boolean)
              .join(" · "),
          }
        : person,
    ),
  }));
  return (
    <ActionForm action={staffPosition} className="auth-form">
      <input type="hidden" name="meetingId" value={id} />
      <BackField back={back} />
      {backTeam && <input type="hidden" name="backTeam" value={backTeam} />}
      <input type="hidden" name="version" value={view.version} />
      <input type="hidden" name="positionId" value={p.id} />
      <input type="hidden" name="roleName" value={p.role} />
      <input type="hidden" name="teamName" value={team.name} />
      <input type="hidden" name="expected" value={p.assignment?.id ?? ""} />
      <input type="hidden" name="status" value={p.assignment?.status ?? ""} />
      <input
        type="hidden"
        name="respondedAt"
        value={p.assignment?.respondedAt ?? ""}
      />
      {published && (
        <p className="muted">
          La reunión está publicada: al asignar se avisa a quien tiene cuenta.
        </p>
      )}
      {coordination?.responsible && (
        <p>
          <strong>{team.name} tiene responsable.</strong> Asignás como
          excepción.
        </p>
      )}
      {day && nobodyAsked(team.id) && (
        <div className="assign-ask">
          <p>Todavía no se preguntó quién puede el {meetingDayLabel(day)}.</p>
          <Link href={`/mi-area/equipo?tab=disponibilidad&equipo=${team.id}`}>
            Preguntar quién puede
          </Link>
        </div>
      )}
      <AssignPicker
        groups={groups}
        unchecked={board.unchecked(team.id)}
        idPrefix={p.id}
      />
      {/* Without the day (assigning without reading the meeting) absences are
        unknown: keep the reason at hand, or the database could only refuse. */}
      {!day && (
        <Field
          id={`motivo-${p.id}`}
          label="Motivo, si la persona marcó que no está disponible ese día"
          hint="Queda registrado para Coordinación. Entre 3 y 300 caracteres."
        >
          {(attrs) => (
            <input name="unavailableReason" maxLength={300} {...attrs} />
          )}
        </Field>
      )}
    </ActionForm>
  );
}
