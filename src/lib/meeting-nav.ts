import { cache } from "react";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";

// «Reunión por momento»: what the meeting header needs to decide which moments
// and shortcuts to draw. It only reads; every page and every RPC behind a link
// keeps its own guard, so a link that appears here never grants anything.
export type MeetingNav = {
  title: string;
  /** ISO date (yyyy-mm-dd) of the meeting. */
  date: string;
  status: string;
  published: boolean;
  /** can_edit_meetings, regardless of the meeting being over. */
  canPlan: boolean;
  /** Same rule the consult view used for «Editar cronograma». */
  canEdit: boolean;
  canShare: boolean;
  canStaff: boolean;
  /** Teams whose content this person may load (team_note_editor_teams). */
  teams: { id: string; name: string }[];
};

const row = z.object({
  title: z.string(),
  date: z.string().nullable(),
  status: z.string(),
  published_revision_id: z.string().nullable(),
});
const teams = z.array(z.object({ id: z.uuid(), name: z.string() }));

export const loadMeetingNav = cache(
  async (id: string): Promise<MeetingNav | null> => {
    try {
      const a = await requireAccess();
      if (a.state !== "approved") return null;
      const [meeting, plan, share, staff, editable] = await Promise.all([
        a.client
          .from("meeting_list")
          .select("title,date,status,published_revision_id")
          .eq("id", id)
          .maybeSingle(),
        a.client.rpc("can_edit_meetings", { p_org: a.orgId }),
        a.client.rpc("can_share_program", { p_org: a.orgId }),
        a.client.rpc("can_staff_meeting", { p_meeting: id }),
        a.client.rpc("team_note_editor_teams", { p_org: a.orgId }),
      ]);
      const parsed = row.safeParse(meeting.data);
      if (meeting.error || !parsed.success) return null;
      const editableTeams = teams.safeParse(editable.data ?? []);
      const canPlan = plan.data === true;
      return {
        title: parsed.data.title,
        date: parsed.data.date ?? "",
        status: parsed.data.status,
        published: parsed.data.published_revision_id !== null,
        canPlan,
        canEdit:
          canPlan && !["finished", "cancelled"].includes(parsed.data.status),
        canShare: share.data === true,
        canStaff: staff.data === true,
        teams: editableTeams.success ? editableTeams.data : [],
      };
    } catch {
      // The header is a convenience: the page below answers for itself.
      return null;
    }
  },
);

export type Moment = "preparar" | "envivo" | "cierre";

/** Which of the three moments this person gets (same visibility as before). */
export function visibleMoments(nav: MeetingNav): Moment[] {
  const moments: Moment[] = ["preparar"];
  if ((nav.published && nav.status !== "cancelled") || nav.canPlan)
    moments.push("envivo");
  if (nav.canPlan || nav.status === "finished") moments.push("cierre");
  return moments;
}

/** «Personas» shows only when at least one of its sections is reachable. */
export function hasPersonas(nav: MeetingNav): boolean {
  return nav.canStaff || nav.canPlan || nav.teams.length > 0;
}

/** «Compartir» keeps the rule «Compartir programa» had. */
export function canShareProgram(nav: MeetingNav): boolean {
  return nav.canShare && nav.published && nav.status !== "cancelled";
}

/** Who may send an observation (editors write the program instead). */
export function canSendObservation(nav: MeetingNav): boolean {
  return !nav.canEdit && nav.status !== "cancelled";
}

/** «Programa» opens the editor for who edits, the consult view otherwise. */
export function programaHref(id: string, nav: MeetingNav): string {
  return nav.canEdit ? `/cronograma/${id}` : `/cronograma/${id}/ver`;
}
