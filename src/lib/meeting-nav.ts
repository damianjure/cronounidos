import { cache } from "react";
import { isDbError } from "@/lib/db-errors";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import {
  confirmationSnapshot,
  type ConfirmationRow,
} from "@/lib/confirmations/model";
import { loadOutcome } from "@/lib/load-outcome";
import {
  blockLinks,
  materialView,
  messageSlides,
} from "@/lib/music/repertoire";
import { opensViewOnly, readCanPublish } from "@/lib/meeting-nav-rules";
import { permissionRpc } from "@/lib/permission-rpc";

// «Reunión por momento»: what the meeting header needs to decide which moments
// and shortcuts to draw. It only reads; every page and every RPC behind a link
// keeps its own guard, so a link that appears here never grants anything.
export type MeetingNav = {
  title: string;
  /** ISO date (yyyy-mm-dd) of the meeting. */
  date: string;
  status: string;
  published: boolean;
  /** Start time as HH:MM, or empty when the meeting has none. */
  time?: string;
  /** can_edit_meetings, regardless of the meeting being over. */
  canPlan: boolean;
  /** Same rule the consult view used for «Editar cronograma». */
  canEdit: boolean;
  /** Only asked for a published meeting; undefined when unknown. */
  canPublish?: boolean;
  canShare: boolean;
  canStaff: boolean;
  /** Teams whose content this person may load (team_note_editor_teams). */
  teams: { id: string; name: string }[];
  /** The live session of this meeting is running right now (not interrupted). */
  liveRunning?: boolean;
  /** The live session was ever started (running, interrupted or ended). */
  liveStarted?: boolean;
};

/**
 * Whether the live session is running, and whether it ever started: the same
 * table the list and the home read. A failed or empty read says «no», so a
 * screen never breaks for it.
 */
async function readLive(
  client: Awaited<ReturnType<typeof requireAccess>>["client"],
  id: string,
  published: boolean,
): Promise<{ liveRunning: boolean; liveStarted: boolean }> {
  const none = { liveRunning: false, liveStarted: false };
  if (!published || !client) return none;
  try {
    const live = await client
      .from("meeting_live_state")
      .select("status")
      .eq("meeting_id", id)
      .maybeSingle();
    if (live.error || !live.data) return none;
    const status = live.data.status;
    return {
      liveRunning: status === "running",
      liveStarted: ["running", "interrupted", "finished"].includes(status),
    };
  } catch {
    return none;
  }
}

const row = z.object({
  org_id: z.uuid(),
  title: z.string(),
  date: z.string().nullable(),
  status: z.string(),
  published_revision_id: z.string().nullable(),
  start_local_time: z.string().nullable().optional(),
});
const teams = z.array(z.object({ id: z.uuid(), name: z.string() }));

export const loadMeetingNav = cache((id: string) =>
  loadOutcome<MeetingNav>(async () => {
    if (!z.uuid().safeParse(id).success) return null;
    const a = await requireAccess();
    if (a.state !== "approved") throw new Error("Meeting access unavailable");
    const meeting = await a.client
      .from("meeting_list")
      .select("org_id,title,date,status,published_revision_id,start_local_time")
      .eq("id", id)
      .eq("org_id", a.orgId)
      .maybeSingle();
    if (meeting.error) throw meeting.error;
    if (meeting.data === null) return null;
    const parsed = row.parse(meeting.data);
    if (parsed.org_id !== a.orgId) return null;

    // Do not infer membership or existence from permissions RPCs.
    const [plan, share, staff, editable, canPublish, live] = await Promise.all([
      permissionRpc(a.client, "can_edit_meetings", { p_org: a.orgId }),
      permissionRpc(a.client, "can_share_program", { p_org: a.orgId }),
      permissionRpc(a.client, "can_staff_meeting", { p_meeting: id }),
      permissionRpc(a.client, "team_note_editor_teams", { p_org: a.orgId }),
      parsed.status === "published"
        ? readCanPublish(a.client, a.orgId)
        : undefined,
      readLive(a.client, id, parsed.published_revision_id !== null),
    ]);
    for (const result of [plan, share, staff, editable]) {
      if (result.error) throw result.error;
    }
    const boolean = z.boolean();
    const canPlan = boolean.parse(plan.data);
    return {
      title: parsed.title,
      date: parsed.date ?? "",
      time: parsed.start_local_time?.slice(0, 5) ?? "",
      status: parsed.status,
      published: parsed.published_revision_id !== null,
      canPlan,
      canEdit: canPlan && !["finished", "cancelled"].includes(parsed.status),
      canPublish,
      canShare: boolean.parse(share.data),
      canStaff: boolean.parse(staff.data),
      teams: teams.parse(editable.data),
      ...live,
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
  /** Changes not published yet, for who edits: what «Programa» shows. */
  draft?: { id: string; date: string; time: string };
  /** May staff the meeting but not read it: only posts and answers are drawn. */
  staffingOnly?: boolean;
};

const scopeRow = z.object({
  org_id: z.uuid(),
  title: z.string(),
  date: z.string().nullable(),
  status: z.string(),
  published_revision_id: z.string().nullable(),
  draft_revision_id: z.string().nullable(),
  start_local_time: z.string().nullable().optional(),
});
const staffedRow = z.object({
  title: z.string(),
  closed: z.boolean(),
  date: z.string().nullish(),
});

/**
 * A team grant to assign does not include reading the meeting row. The staffing
 * RPC is the guard (the one the retired «Puestos» screen relied on): it answers
 * with the title or says «Forbidden», which stays a plain «not found».
 */
async function loadStaffingOnlyNav(
  a: { client: Awaited<ReturnType<typeof requireAccess>>["client"] },
  id: string,
): Promise<PersonasNav | null> {
  const { data, error } = await a.client!.rpc("get_meeting_staffing", {
    p_meeting: id,
  });
  if (error) {
    if (isDbError(error, "forbidden")) return null;
    throw error;
  }
  const staffed = staffedRow.parse(data);
  const confirmations = await loadConfirmationScope(id);
  return {
    title: staffed.title,
    date: "",
    status: staffed.closed ? "finished" : "draft",
    published: false,
    canPlan: false,
    canEdit: false,
    canShare: false,
    canStaff: true,
    teams: [],
    canConfirm: confirmations.manages,
    revisionId: null,
    day: staffed.date ?? null,
    staffingOnly: true,
  };
}

const revisionRows = z.array(
  z.object({
    id: z.string(),
    title: z.string(),
    local_date: z.string().nullable(),
    start_local_time: z.string().nullable().optional(),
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
    if (isDbError(response.error, "forbidden"))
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
        "org_id,title,date,status,published_revision_id,draft_revision_id,start_local_time",
      )
      .eq("id", id)
      .eq("org_id", a.orgId)
      .maybeSingle();
    if (meeting.error) throw meeting.error;
    if (meeting.data === null) return loadStaffingOnlyNav(a, id);
    const parsed = scopeRow.parse(meeting.data);
    if (parsed.org_id !== a.orgId) return null;

    const revisionIds = [
      parsed.draft_revision_id,
      parsed.published_revision_id,
    ].filter((value): value is string => value !== null);
    const [
      revisions,
      plan,
      share,
      staff,
      editable,
      confirmations,
      canPublish,
      live,
    ] = await Promise.all([
      revisionIds.length
        ? a.client
            .from("meeting_revisions")
            .select("id,title,local_date,start_local_time")
            .in("id", revisionIds)
        : { data: [], error: null },
      permissionRpc(a.client, "can_edit_meetings", { p_org: a.orgId }),
      permissionRpc(a.client, "can_share_program", { p_org: a.orgId }),
      permissionRpc(a.client, "can_staff_meeting", { p_meeting: id }),
      permissionRpc(a.client, "team_note_editor_teams", { p_org: a.orgId }),
      loadConfirmationScope(id),
      parsed.status === "published"
        ? readCanPublish(a.client, a.orgId)
        : undefined,
      readLive(a.client, id, parsed.published_revision_id !== null),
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
    const canEdit =
      canPlan && !["finished", "cancelled"].includes(parsed.status);
    return {
      title: shown?.title ?? parsed.title,
      date: shown?.local_date ?? parsed.date ?? "",
      time:
        (shown?.start_local_time ?? parsed.start_local_time)?.slice(0, 5) ?? "",
      status: parsed.status,
      published: parsed.published_revision_id !== null,
      canPlan,
      canEdit,
      canPublish,
      canShare: boolean.parse(share.data),
      canStaff: boolean.parse(staff.data),
      teams: teams.parse(editable.data),
      ...live,
      canConfirm: confirmations.manages,
      revisionId: parsed.draft_revision_id ?? parsed.published_revision_id,
      // Same day the database checks: draft, else published, else the meeting.
      day: (draft ?? published)?.local_date ?? parsed.date ?? null,
      ...(canEdit && draft && published
        ? {
            draft: {
              id: draft.id,
              date: draft.local_date ?? "",
              time: draft.start_local_time?.slice(0, 5) ?? "",
            },
          }
        : {}),
    };
  }),
);

export type Moment = "preparar" | "envivo" | "cierre";

/**
 * En vivo and Cierre in the single row of tabs (owner, 07/12/2026: «Sí,
 * ocultarlas»): a tab shows only when it has something to show. En vivo once
 * the meeting is published; Cierre once it started live or is finished (owner,
 * 18/12/2026: the day alone is not enough, before that it only repeated Inicio,
 * Personas and En vivo). Only the row: page access still follows
 * `visibleMoments`.
 */
export function meetingTabMoments(nav: MeetingNav): Moment[] {
  if (nav.status === "cancelled") return [];
  const allowed = visibleMoments(nav);
  const tabs: Moment[] = [];
  if (nav.published && allowed.includes("envivo")) tabs.push("envivo");
  if (cierreStarted(nav) && allowed.includes("cierre")) tabs.push("cierre");
  return tabs;
}

/** Cierre has something to close only once the meeting started live or ended. */
export function cierreStarted(nav: MeetingNav): boolean {
  return nav.status === "finished" || nav.liveStarted === true;
}

/** Which of the three moments this person gets (same visibility as before). */
export function visibleMoments(nav: MeetingNav): Moment[] {
  const moments: Moment[] = ["preparar"];
  // A cancelled meeting never started: there is nothing to run or to close.
  if (nav.status === "cancelled") return moments;
  if (nav.published || nav.canPlan) moments.push("envivo");
  if (nav.canPlan || nav.status === "finished") moments.push("cierre");
  return moments;
}

/**
 * «Personas» shows only when at least one of its sections is reachable. The
 * content of a team moved to Programa (02/12/2026), so having a team to write
 * for no longer opens it.
 */
export function hasPersonas(nav: MeetingNav): boolean {
  return nav.canStaff || nav.canPlan;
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
  return nav.status !== "cancelled" && nav.status !== "finished";
}

/**
 * «Programa» opens the editor for who edits, the consult view otherwise (and
 * for a published meeting they cannot publish: «Editar» is there).
 */
export function programaHref(id: string, nav: MeetingNav): string {
  return nav.canEdit && !opensViewOnly(nav)
    ? `/cronograma/${id}`
    : `/cronograma/${id}/ver`;
}

/**
 * The two tabs of Preparar that belong to one team, not to everybody (DECISIONS
 * 25/11/2026): «Música» es de Música y «Material» de Multimedia, y cada una
 * aparece solo si el equipo de la persona tiene algo en esa reunión.
 */
export type ContenidoTab = "musica" | "material";

/** A team of the person with the area it belongs to and whether their function there is the main one. */
export type TeamRole = {
  teamId: string;
  areaKey: string | null;
  primary: boolean;
};

const CONTENT_AREA: Record<ContenidoTab, string> = {
  musica: "music",
  material: "multimedia",
};

/**
 * Which of «Música» and «Material» have something for this person in this
 * meeting, in order (the shortcuts of Inicio). Both teams can be theirs at once (Música and Multimedia): the tab of the team
 * where their function is the main one goes first, and Música goes first when
 * neither is marked, so the order never changes on its own.
 */
export function musicaMaterialTabs(input: {
  teams: TeamRole[];
  /** Songs of this meeting's repertoire, as the caller reads them. */
  songs: number;
  /** Material blocks of this meeting that received something. */
  material: number;
}): ContenidoTab[] {
  return orderedTabs(input.teams, {
    musica: input.songs > 0,
    material: input.material > 0,
  });
}

/**
 * Same owner check and order as `musicaMaterialTabs`, for the tabs the person
 * may read whether or not they hold anything yet.
 */
function orderedTabs(
  teams: TeamRole[],
  wanted: Record<ContenidoTab, boolean>,
): ContenidoTab[] {
  const owns = (tab: ContenidoTab) =>
    teams.some((team) => team.areaKey === CONTENT_AREA[tab]);
  const tabs: ContenidoTab[] = [];
  if (wanted.musica && owns("musica")) tabs.push("musica");
  if (wanted.material && owns("material")) tabs.push("material");
  if (tabs.length < 2) return tabs;
  const primary = (tab: ContenidoTab) =>
    teams.some((team) => team.areaKey === CONTENT_AREA[tab] && team.primary);
  return primary("material") && !primary("musica")
    ? ["material", "musica"]
    : ["musica", "material"];
}

/**
 * Programa and Admin open «Material» to load it, even before anything arrived;
 * Multimedia's own team already gets it from its team.
 */
export function withMaterialAccess(
  tabs: ContenidoTab[],
  canOpenMaterial: boolean,
  ownsMultimedia: boolean,
): ContenidoTab[] {
  return canOpenMaterial && !ownsMultimedia && !tabs.includes("material")
    ? [...tabs, "material"]
    : tabs;
}

/**
 * Material blocks that received a song, a note or a link; the rest are empty.
 * `linkBlockKeys` are the block keys of the links the viewer can see.
 * `slideBlockKeys` are activities whose message slides were passed on; they
 * count even when the view has no block for them (nothing else was received).
 */
export function materialContentCount(
  view: {
    blocks: {
      blockKey?: string;
      songs: readonly unknown[];
      notes: readonly unknown[];
    }[];
  } | null,
  linkBlockKeys: readonly string[] = [],
  slideBlockKeys: readonly string[] = [],
): number {
  if (!view) return 0;
  const linked = new Set(linkBlockKeys);
  const slides = new Set(slideBlockKeys);
  const counted = view.blocks.filter(
    (b) =>
      b.songs.length > 0 ||
      b.notes.length > 0 ||
      (b.blockKey !== undefined &&
        (linked.has(b.blockKey) || slides.has(b.blockKey))),
  );
  for (const b of view.blocks) if (b.blockKey) slides.delete(b.blockKey);
  return counted.length + slides.size;
}

/** «Desde «Te toca» y la tarjeta de Inicio se llega en un toque». */
export function contenidoLinks(id: string, tabs: ContenidoTab[]) {
  return tabs.map((key) =>
    key === "musica"
      ? { key, href: `/repertorio/${id}`, label: "Ver la música" }
      : { key, href: `/material/${id}`, label: "Ver el material" },
  );
}

const areaTeamRows = z.array(
  z.object({
    team_id: z.uuid(),
    teams: z.object({ area_key: z.string().nullable() }).nullable(),
  }),
);
const myFunctions = z.array(
  z.object({ team_id: z.uuid(), is_primary: z.boolean() }),
);
const songCounts = z.array(
  z.object({
    meeting_id: z.uuid(),
    songs: z.number().nullable(),
    shared: z.boolean().nullish(),
  }),
);
const pastorRows = z.array(z.object({ user_id: z.string() }));

/**
 * What this person gets of «Música» and «Material» in one meeting. `tabs` are
 * the ones of their team they can read, even when still empty (the header);
 * `shortcuts` only those with something loaded (Inicio and «Te toca»). Reads
 * only to decide what to draw — every screen behind them keeps its own guard —
 * so any failure just leaves them out instead of breaking the header.
 */
export const loadMeetingContents = cache(
  async (
    id: string,
  ): Promise<{ tabs: ContenidoTab[]; shortcuts: ContenidoTab[] }> => {
    const none = {
      tabs: [] as ContenidoTab[],
      shortcuts: [] as ContenidoTab[],
    };
    if (!z.uuid().safeParse(id).success) return none;
    try {
      const a = await requireAccess();
      if (a.state !== "approved") return none;
      const [areas, functions, pastorRead] = await Promise.all([
        a.client
          .from("area_roles")
          .select("team_id,teams(area_key)")
          .eq("org_id", a.orgId)
          .eq("user_id", a.user.id),
        a.client.rpc("my_team_functions"),
        a.client
          .from("pastor_access")
          .select("user_id")
          .eq("org_id", a.orgId)
          .eq("user_id", a.user.id),
      ]);
      if (areas.error || functions.error) return none;
      const parsedAreas = areaTeamRows.safeParse(areas.data);
      const parsedFunctions = myFunctions.safeParse(functions.data);
      if (!parsedAreas.success || !parsedFunctions.success) return none;
      const primary = new Set(
        parsedFunctions.data
          .filter((row) => row.is_primary)
          .map((row) => row.team_id),
      );
      const teams: TeamRole[] = parsedAreas.data.map((row) => ({
        teamId: row.team_id,
        areaKey: row.teams?.area_key ?? null,
        primary: primary.has(row.team_id),
      }));
      // The Pastor has no team: «Música» is theirs once it was shared.
      const pastorOwn = pastorRows.safeParse(pastorRead.data);
      const pastor =
        pastorOwn.success &&
        pastorOwn.data.some((row) => row.user_id === a.user.id);
      const has = (tab: ContenidoTab) =>
        teams.some((team) => team.areaKey === CONTENT_AREA[tab]);
      const [counts, material, links, slides, canOpen] = await Promise.all([
        has("musica") || pastor
          ? a.client.rpc("repertoire_song_counts", { p_meetings: [id] })
          : null,
        has("material")
          ? a.client.rpc("get_material", { p_meeting: id })
          : null,
        has("material")
          ? a.client.rpc("list_block_links", { p_meeting: id })
          : null,
        has("material")
          ? a.client.rpc("get_message_slides", { p_meeting: id })
          : null,
        has("material")
          ? null
          : // Same door as `get_material`, for this very meeting: a private
            // rehearsal closes it for an Integrante de Coordinación.
            a.client.rpc("lyrics_review_status", { p_meeting: id }),
      ]);
      let songs = 0;
      // A row for the meeting means the setlist is readable, whatever `songs` says.
      let songsReadable = false;
      let shared = false;
      if (counts && !counts.error) {
        const rows = songCounts.safeParse(counts.data);
        const found = rows.success
          ? rows.data.find((row) => row.meeting_id === id)
          : undefined;
        songsReadable = found !== undefined;
        songs = found?.songs ?? 0;
        shared = found?.shared === true;
      }
      let materialBlocks = 0;
      let materialReadable = false;
      if (material && !material.error) {
        const view = materialView.safeParse(material.data);
        materialReadable = view.success;
        // A failed link read only drops the links: songs and notes still count.
        const linkRows =
          links && !links.error ? blockLinks.safeParse(links.data) : null;
        // Same for the slides of a message: a failed read drops only them.
        const slideRows =
          slides && !slides.error ? messageSlides.safeParse(slides.data) : null;
        materialBlocks = materialContentCount(
          view.success ? view.data : null,
          linkRows?.success ? linkRows.data.map((l) => l.blockKey) : [],
          slideRows?.success ? slideRows.data.map((r) => r.blockKey) : [],
        );
      }
      const open = (list: ContenidoTab[]) =>
        withMaterialAccess(
          list,
          canOpen !== null && !canOpen.error,
          has("material"),
        );
      const own = orderedTabs(teams, {
        musica: songsReadable,
        material: materialReadable,
      });
      const pastorMusic = pastor && shared && !own.includes("musica");
      return {
        tabs: open(pastorMusic ? ["musica", ...own] : own),
        shortcuts: open(
          musicaMaterialTabs({ teams, songs, material: materialBlocks }),
        ),
      };
    } catch {
      return none;
    }
  },
);
