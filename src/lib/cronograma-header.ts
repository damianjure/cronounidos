import { z } from "zod";
import type { requireAccess } from "@/lib/auth";
import {
  confirmationSnapshot,
  personStatus,
  type ConfirmationRow,
} from "@/lib/confirmations/model";
import type { AnswerStatus } from "@/lib/status-chip";
import {
  coverageRanges,
  matrixRows,
  type MatrixRow,
} from "@/lib/staffing/coverage";
import { staffing } from "@/lib/staffing/model";
import { avatarUrls } from "@/lib/profile-photo";
import { permissionRpc } from "@/lib/permission-rpc";

// Etapa 4.2 · encabezado de Crono (decisión del 25/11/2026): contadores
// tocables, píldoras «Mis reuniones · Todas» con su cuenta y las caras de la
// tarjeta. Solo presentación: nada de esto concede lectura; cada dato sale de
// una lectura que la persona ya tenía.

export type Scope = "mine" | "all";
type Params = Record<string, string | string[] | undefined>;

/**
 * The chosen pill. «Todas» is today's list, so it is the default. «Mis
 * reuniones» reads `my_assignment_calendar`, which only lists what is still to
 * come: in the history it falls back to «Todas».
 */
export function scopeFrom(params: Params, view: "upcoming" | "history"): Scope {
  const value = params.scope;
  if (value === "mine" && view === "upcoming") return "mine";
  return "all";
}

/** Adds the pill to a list link; «Todas» is the default and stays implicit. */
export function withScope(href: string, scope: Scope): string {
  return scope === "all" ? href : `${href}&scope=${scope}`;
}

// Who still has to answer goes first, then a decline, then what is settled.
const RANK: Record<AnswerStatus, number> = {
  pending: 0,
  unsure: 1,
  unavailable: 2,
  confirmed: 3,
};

type Face = {
  personId: string;
  name: string;
  status: AnswerStatus;
  /** The viewer may assign for this person's team (`assign`), so may replace them. */
  canReplace?: boolean;
  /** Storage path of the photo; `loadFaces` swaps it for a signed link. */
  photoPath?: string | null;
  /** Signed link to the photo, when the person has one and the viewer may see it. */
  photoUrl?: string | null;
};
/** One team of a meeting: its people (who still waits first) and its posts. */
export type TeamRing = {
  id?: string;
  name: string;
  people: Face[];
  confirmed: number;
  total: number;
  /** Required posts with nobody assigned. */
  vacant: number;
  /** The viewer may assign people to this team's posts. */
  canAssign?: boolean;
};

type PersonRow = Pick<ConfirmationRow, "personId" | "personName" | "status"> & {
  teamName?: string | null;
  avatarPath?: string | null;
  canEditNote?: boolean;
};

/** One face per person, with the answer that still waits. */
function facesOf(rows: PersonRow[]): Face[] {
  const byPerson = new Map<string, PersonRow[]>();
  for (const row of rows) {
    const own = byPerson.get(row.personId) ?? [];
    own.push(row);
    byPerson.set(row.personId, own);
  }
  return [...byPerson]
    .map(([personId, own]) => ({
      personId,
      name: own[0].personName,
      status: personStatus(own as ConfirmationRow[]),
      photoPath: own.find((row) => row.avatarPath)?.avatarPath ?? null,
      canReplace: own.some((row) => row.canEditNote === true),
    }))
    .sort((a, b) => RANK[a.status] - RANK[b.status]);
}

/**
 * The count is the one of «Personas» (owner, 23/12/2026): required posts
 * confirmed, never people. The people only fill each team's sheet. Without
 * required posts there is nothing to count, so it gives `null`.
 */
export function faceSummary(
  rows: PersonRow[],
  posts: (Pick<MatrixRow, "teamName" | "priority" | "status"> &
    Partial<Pick<MatrixRow, "teamId">>)[],
  /** Teams where the viewer may assign. */
  assignable: ReadonlySet<string> = new Set(),
): {
  confirmed: number;
  total: number;
  /** Required posts whose person answered «no puedo». */
  unavailable: number;
  teams: TeamRing[];
} | null {
  const required = posts.filter((post) => post.priority !== "optional");
  if (required.length === 0) return null;
  const count = (list: typeof required, status: MatrixRow["status"]) =>
    list.filter((post) => post.status === status).length;
  const teams = [...new Set(required.map((post) => post.teamName))].map(
    (name): TeamRing => {
      const own = required.filter((post) => post.teamName === name);
      const id = own[0].teamId;
      return {
        id,
        name,
        canAssign: id !== undefined && assignable.has(id),
        people: facesOf(rows.filter((row) => row.teamName === name)),
        confirmed: count(own, "confirmed"),
        total: own.length,
        vacant: count(own, null),
      };
    },
  );
  // Teams that still wait come first, then by name.
  teams.sort(
    (a, b) =>
      Number(a.confirmed === a.total) - Number(b.confirmed === b.total) ||
      a.name.localeCompare(b.name, "es", { sensitivity: "base" }),
  );
  return {
    confirmed: count(required, "confirmed"),
    total: required.length,
    unavailable: count(required, "unavailable"),
    teams,
  };
}

type Client = Extract<
  Awaited<ReturnType<typeof requireAccess>>,
  { state: "approved" }
>["client"];
// A filter by ids travels in the URL: a person has a handful of upcoming
// assignments and a team a few rehearsals, so a hundred is a bound, not a cut.
const MAX_IDS = 100;
const idRows = z.array(z.object({ id: z.uuid() }));
const mineRows = z.array(z.object({ meeting_id: z.uuid() }));

type Summary = NonNullable<ReturnType<typeof faceSummary>>;

/**
 * Swaps each storage path for a short-lived signed link (one call for the whole
 * list). Decoration only: a failure just leaves the initials.
 */
async function attachPhotos(
  client: Client,
  faces: Map<string, Summary | null>,
) {
  const everyone = [...faces.values()].flatMap((summary) =>
    (summary?.teams ?? []).flatMap((team) => team.people),
  );
  const urls = await avatarUrls(
    client,
    everyone.map((person) => person.photoPath),
  );
  for (const person of everyone) {
    person.photoUrl = person.photoPath
      ? (urls.get(person.photoPath) ?? null)
      : null;
    delete person.photoPath;
  }
}

/**
 * The upcoming rehearsals the person can read: `meetings` RLS only lets the
 * owner team's members (and Administración) see a rehearsal, so this is «the
 * rehearsals of my teams» without naming the teams. A rehearsal is told apart
 * by `owner_team_id`, never by `parent_meeting_id` (a parallel program).
 * `null` is a failed read.
 */
async function loadEnsayoIds(
  client: Client,
  orgId: string,
  today: string,
  teamIds?: string[],
): Promise<string[] | null> {
  if (teamIds && teamIds.length === 0) return [];
  let query = client
    .from("meetings")
    .select("id")
    .eq("org_id", orgId)
    .is("parent_meeting_id", null)
    .not("owner_team_id", "is", null)
    .gte("date", today)
    .in("status", ["draft", "published"])
    .order("date")
    .limit(MAX_IDS);
  if (teamIds) query = query.in("owner_team_id", teamIds);
  const response = await query;
  if (response.error) return null;
  const rows = idRows.safeParse(response.data);
  return rows.success ? rows.data.map((row) => row.id) : null;
}

const teamRows = z.array(z.object({ team_id: z.uuid() }));

/**
 * The teams to narrow rehearsals to. Only Administración reads rehearsals of
 * teams that are not theirs; everyone else keeps what they can read
 * (`undefined`). `null` is a failed read.
 */
async function adminOwnTeams(
  client: Client,
  orgId: string,
  userId: string,
): Promise<string[] | undefined | null> {
  const admin = await permissionRpc(client, "has_permission", {
    p_org: orgId,
    p_permission: "administer",
    p_team: null,
  });
  if (admin.error) return null;
  if (admin.data !== true) return undefined;
  const [profile, led] = await Promise.all([
    client
      .from("profiles")
      .select("person_id")
      .eq("user_id", userId)
      .maybeSingle(),
    client
      .from("area_roles")
      .select("team_id")
      .eq("org_id", orgId)
      .eq("user_id", userId),
  ]);
  if (profile.error || led.error) return null;
  const personId = profile.data?.person_id as string | null | undefined;
  const member = personId
    ? await client
        .from("team_memberships")
        .select("team_id")
        .eq("org_id", orgId)
        .eq("person_id", personId)
    : { data: [], error: null };
  if (member.error) return null;
  const rows = teamRows.safeParse([
    ...(led.data ?? []),
    ...(member.data ?? []),
  ]);
  return rows.success ? [...new Set(rows.data.map((r) => r.team_id))] : null;
}

/**
 * «Mis reuniones»: the upcoming meetings the person is assigned to (the reader
 * Inicio uses, `my_assignment_calendar`) plus the rehearsals of their teams
 * (for Administración too, although it reads every rehearsal). `null` means a
 * read failed: it is
 * never taken as «none».
 */
export async function loadMineIds(
  client: Client,
  orgId: string,
  today: string,
  userId: string,
): Promise<string[] | null> {
  // One's own assignments do not depend on the teams: only the rehearsals do.
  const [assigned, rehearsals] = await Promise.all([
    client.rpc("my_assignment_calendar"),
    adminOwnTeams(client, orgId, userId).then((teams) =>
      teams === null ? null : loadEnsayoIds(client, orgId, today, teams),
    ),
  ]);
  if (assigned.error || rehearsals === null) return null;
  const rows = mineRows.safeParse(assigned.data);
  if (!rows.success) return null;
  return [
    ...new Set([...rows.data.map((row) => row.meeting_id), ...rehearsals]),
  ].slice(0, MAX_IDS);
}

/**
 * How many upcoming meetings the person can read, or how many of `ids`. `null`
 * when the count could not be read: the counter then stays out rather than
 * saying a number nobody measured.
 */
export async function countUpcoming(
  client: Client,
  orgId: string,
  today: string,
  ids?: string[],
): Promise<number | null> {
  if (ids && ids.length === 0) return 0;
  let query = client
    .from("meeting_list")
    .select("id", { count: "exact", head: true })
    .eq("org_id", orgId)
    .gte("date", today)
    .in("status", ["draft", "published"]);
  if (ids) query = query.in("id", ids);
  const response = await query;
  return response.error || typeof response.count !== "number"
    ? null
    : response.count;
}

/**
 * The coverage of each meeting: its required posts, from the reader Calendario
 * uses, and its people, from the meeting's own confirmations. A failed or
 * refused read leaves that card without it; it never takes the list down.
 */
export async function loadFaces(
  client: Client,
  orgId: string,
  meetings: { id: string; date: string }[],
) {
  /** `null`: read, and the meeting has no required posts («Sin puestos»). */
  const faces = new Map<string, Summary | null>();
  if (meetings.length === 0) return faces;
  try {
    const reads = await Promise.all([
      Promise.all(
        coverageRanges(meetings.map((m) => m.date).sort()).map((range) =>
          client.rpc("coverage_matrix", { p_org: orgId, ...range }),
        ),
      ),
      Promise.all(
        meetings.map((m) =>
          client.rpc("get_meeting_confirmations", { p_meeting: m.id }),
        ),
      ),
      // Who may assign depends on the team, not on the meeting: one read says it
      // for the whole list. Without it, nobody is offered to complete a team.
      Promise.resolve(
        client.rpc("get_meeting_staffing", { p_meeting: meetings[0].id }),
      ).catch(() => null),
    ]);
    if (reads[0].some((read) => read.error)) return faces;
    const view = staffing.safeParse(reads[2]?.error ? null : reads[2]?.data);
    const assignable = new Set(
      view.success
        ? view.data.teams.filter((t) => t.canAssign).map((t) => t.id)
        : [],
    );
    const posts = reads[0].flatMap((read) => matrixRows.parse(read.data));
    meetings.forEach(({ id }, index) => {
      const own = posts.filter((post) => post.meetingId === id);
      // The people's read is refused when nobody is assigned: the posts alone
      // already say it, so the card is not left without its count.
      if (own.every((post) => post.status === null)) {
        faces.set(id, faceSummary([], own, assignable));
        return;
      }
      const response = reads[1][index];
      if (response.error) return;
      const snapshot = confirmationSnapshot.safeParse(response.data);
      if (!snapshot.success) return;
      faces.set(id, faceSummary(snapshot.data.assignments, own, assignable));
    });
  } catch {
    return faces; /* the cards stay without coverage */
  }
  await attachPhotos(client, faces);
  return faces;
}
