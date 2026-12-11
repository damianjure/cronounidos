import type { ReactNode } from "react";
import { removeTeamMember } from "@/app/(interno)/personas/actions";
import { ConfirmForm } from "@/components/confirm-form";
import { SubmitButton } from "@/components/submit-button";
import { TeamFunctionsForm } from "./team-functions-form";

// «Quitar del equipo»: one text for the dialog and the paragraph under the button.
export const REMOVE_FROM_TEAM_NOTE =
  "Se quitan sus asignaciones futuras de este equipo y se avisa al Responsable y a Coordinación. Conserva su cuenta y sus otros equipos.";

/**
 * What a member's sheet offers. Each control follows the rule the database
 * applies when it writes: the person's functions need «asignar» on the team
 * (`canAssign`); removing from the roster needs `can_edit_team_list`
 * (`canList`): organization «asignar», the team's Responsable, or an Integrante
 * with «Manejar integrantes».
 */
export function TeamMemberManage({
  teamId,
  personId,
  entryId,
  roles,
  selected,
  canAssign,
  canList,
  responsibleControl,
}: {
  teamId: string;
  personId: string;
  entryId: string;
  roles: { id: string; name: string; active: boolean }[];
  selected: string[];
  canAssign: boolean;
  canList: boolean;
  responsibleControl: ReactNode;
}) {
  return (
    <>
      {canAssign && (
        <TeamFunctionsForm
          teamId={teamId}
          personId={personId}
          roles={roles}
          selected={selected}
        />
      )}
      {responsibleControl}
      {canList && (
        <ConfirmForm
          action={removeTeamMember}
          confirm={{
            title: "¿Quitar del equipo?",
            description: REMOVE_FROM_TEAM_NOTE,
            confirmLabel: "Quitar del equipo",
          }}
        >
          <input type="hidden" name="id" value={entryId} />
          <input type="hidden" name="teamId" value={teamId} />
          <SubmitButton variant="ghost">Quitar del equipo</SubmitButton>
          <p className="muted">{REMOVE_FROM_TEAM_NOTE}</p>
        </ConfirmForm>
      )}
    </>
  );
}
