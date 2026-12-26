import type { ReactNode } from "react";
import { removeTeamMember } from "@/app/(interno)/personas/actions";
import { ConfirmForm } from "@/components/confirm-form";
import { SubmitButton } from "@/components/submit-button";
import { removeFromTeamNote } from "@/lib/remove-from-team";
import { FUNCTIONS_LOCKED_NOTE } from "@/lib/team-permissions";
import { TeamFunctionsForm } from "./team-functions-form";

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
  functionsLocked = false,
  proposed = false,
  responsibleControl,
}: {
  teamId: string;
  personId: string;
  entryId: string;
  roles: { id: string; name: string; active: boolean }[];
  selected: string[];
  canAssign: boolean;
  canList: boolean;
  /** The person leads this team and the viewer may not change their functions. */
  functionsLocked?: boolean;
  /** A pending «ser Responsable» proposal, cancelled with the removal. */
  proposed?: boolean;
  responsibleControl: ReactNode;
}) {
  return (
    <>
      {canAssign && functionsLocked && (
        <p className="muted">{FUNCTIONS_LOCKED_NOTE}</p>
      )}
      {canAssign && !functionsLocked && (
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
            description: removeFromTeamNote({ proposed }),
            confirmLabel: "Quitar del equipo",
          }}
        >
          <input type="hidden" name="id" value={entryId} />
          <input type="hidden" name="teamId" value={teamId} />
          <SubmitButton variant="ghost">Quitar del equipo</SubmitButton>
        </ConfirmForm>
      )}
    </>
  );
}
