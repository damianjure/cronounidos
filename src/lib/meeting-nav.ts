import { cache } from "react";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { loadOutcome } from "@/lib/load-outcome";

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
  org_id: z.uuid(),
  title: z.string(),
  date: z.string().nullable(),
  status: z.string(),
  published_revision_id: z.string().nullable(),
});
const teams = z.array(z.object({ id: z.uuid(), name: z.string() }));

export const loadMeetingNav = cache((id: string) =>
  loadOutcome<MeetingNav>(async () => {
    if (!z.uuid().safeParse(id).success) return null;
    const a = await requireAccess();
    if (a.state !== "approved") throw new Error("Meeting access unavailable");
    const meeting = await a.client
      .from("meeting_list")
      .select("org_id,title,date,status,published_revision_id")
      .eq("id", id)
      .eq("org_id", a.orgId)
      .maybeSingle();
    if (meeting.error) throw meeting.error;
    if (meeting.data === null) return null;
    const parsed = row.parse(meeting.data);
    if (parsed.org_id !== a.orgId) return null;

    // Do not infer membership or existence from permissions RPCs.
    const [plan, share, staff, editable] = await Promise.all([
      a.client.rpc("can_edit_meetings", { p_org: a.orgId }),
      a.client.rpc("can_share_program", { p_org: a.orgId }),
      a.client.rpc("can_staff_meeting", { p_meeting: id }),
      a.client.rpc("team_note_editor_teams", { p_org: a.orgId }),
    ]);
    for (const result of [plan, share, staff, editable]) {
      if (result.error) throw result.error;
    }
    const boolean = z.boolean();
    const canPlan = boolean.parse(plan.data);
    return {
      title: parsed.title,
      date: parsed.date ?? "",
      status: parsed.status,
      published: parsed.published_revision_id !== null,
      canPlan,
      canEdit: canPlan && !["finished", "cancelled"].includes(parsed.status),
      canShare: boolean.parse(share.data),
      canStaff: boolean.parse(staff.data),
      teams: teams.parse(editable.data),
    };
  }),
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

/** Who may send an observation: anyone with access, except in a cancelled meeting. */
export function canSendObservation(nav: MeetingNav): boolean {
  return nav.status !== "cancelled";
}

/** «Programa» opens the editor for who edits, the consult view otherwise. */
export function programaHref(id: string, nav: MeetingNav): string {
  return nav.canEdit ? `/cronograma/${id}` : `/cronograma/${id}/ver`;
}
