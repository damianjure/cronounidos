import { cache } from "react";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import {
  confirmationSnapshot,
  type ConfirmationRow,
} from "@/lib/confirmations/model";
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

/**
 * What the unified «Personas» screen needs beyond the header. It reads the
 * meeting by its id (parallel programs are not in `meeting_list`), always inside
 * the current church, and keeps the access the old screens had: answering for
 * other people (Confirmaciones) needs no permission to assign.
 */
export type PersonasNav = MeetingNav & {
  /** The same rule Confirmaciones used: assignments of someone else are visible. */
  canConfirm: boolean;
  /** Draft revision, else the published one: where the blocks are read. */
  revisionId: string | null;
  /** The day the database checks availability against (draft, else published). */
  day: string | null;
};

const scopeRow = z.object({
  org_id: z.uuid(),
  title: z.string(),
  date: z.string().nullable(),
  status: z.string(),
  published_revision_id: z.string().nullable(),
  draft_revision_id: z.string().nullable(),
});
const revisionRows = z.array(
  z.object({
    id: z.string(),
    title: z.string(),
    local_date: z.string().nullable(),
  }),
);

/**
 * The meeting's assignments the person may answer for, and whether any belongs
 * to someone else. «Forbidden» is the database saying «not yours», not a failure.
 */
export const loadConfirmationScope = cache(async (id: string) => {
  const a = await requireAccess();
  if (a.state !== "approved") throw new Error("Meeting access unavailable");
  const [response, own] = await Promise.all([
    a.client.rpc("get_meeting_confirmations", { p_meeting: id }),
    a.client
      .from("profiles")
      .select("person_id")
      .eq("user_id", a.user.id)
      .maybeSingle(),
  ]);
  if (own.error) throw own.error;
  if (response.error) {
    if (response.error.message.includes("Forbidden"))
      return { snapshot: null, manages: false, ownPersonId: null };
    throw response.error;
  }
  const ownPersonId: string | null = own.data?.person_id ?? null;
  const snapshot = confirmationSnapshot.parse(response.data);
  return {
    snapshot,
    ownPersonId,
    manages: snapshot.assignments.some(
      (row: ConfirmationRow) => row.personId !== ownPersonId,
    ),
  };
});

export const loadPersonasNav = cache((id: string) =>
  loadOutcome<PersonasNav>(async () => {
    if (!z.uuid().safeParse(id).success) return null;
    const a = await requireAccess();
    if (a.state !== "approved") throw new Error("Meeting access unavailable");
    // By id and church; RLS decides what is visible, a miss says nothing more.
    const meeting = await a.client
      .from("meetings")
      .select(
        "org_id,title,date,status,published_revision_id,draft_revision_id",
      )
      .eq("id", id)
      .eq("org_id", a.orgId)
      .maybeSingle();
    if (meeting.error) throw meeting.error;
    if (meeting.data === null) return null;
    const parsed = scopeRow.parse(meeting.data);
    if (parsed.org_id !== a.orgId) return null;

    const revisionIds = [
      parsed.draft_revision_id,
      parsed.published_revision_id,
    ].filter((value): value is string => value !== null);
    const [revisions, plan, share, staff, editable, confirmations] =
      await Promise.all([
        revisionIds.length
          ? a.client
              .from("meeting_revisions")
              .select("id,title,local_date")
              .in("id", revisionIds)
          : { data: [], error: null },
        a.client.rpc("can_edit_meetings", { p_org: a.orgId }),
        a.client.rpc("can_share_program", { p_org: a.orgId }),
        a.client.rpc("can_staff_meeting", { p_meeting: id }),
        a.client.rpc("team_note_editor_teams", { p_org: a.orgId }),
        loadConfirmationScope(id),
      ]);
    for (const result of [revisions, plan, share, staff, editable]) {
      if (result.error) throw result.error;
    }
    const boolean = z.boolean();
    const canPlan = boolean.parse(plan.data);
    const byId = new Map(
      revisionRows.parse(revisions.data).map((rev) => [rev.id, rev]),
    );
    const draft = parsed.draft_revision_id
      ? byId.get(parsed.draft_revision_id)
      : undefined;
    const published = parsed.published_revision_id
      ? byId.get(parsed.published_revision_id)
      : undefined;
    // Same projection as `meeting_list`: published first, else the draft.
    const shown = published ?? draft;
    return {
      title: shown?.title ?? parsed.title,
      date: shown?.local_date ?? parsed.date ?? "",
      status: parsed.status,
      published: parsed.published_revision_id !== null,
      canPlan,
      canEdit: canPlan && !["finished", "cancelled"].includes(parsed.status),
      canShare: boolean.parse(share.data),
      canStaff: boolean.parse(staff.data),
      teams: teams.parse(editable.data),
      canConfirm: confirmations.manages,
      revisionId: parsed.draft_revision_id ?? parsed.published_revision_id,
      // Same day the database checks: draft, else published, else the meeting.
      day: (draft ?? published)?.local_date ?? parsed.date ?? null,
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

/** The unified screen also opens for who may only answer for other people. */
export function hasPersonasScreen(nav: PersonasNav): boolean {
  return hasPersonas(nav) || nav.canConfirm;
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
