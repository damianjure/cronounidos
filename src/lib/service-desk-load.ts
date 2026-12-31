import "server-only";
import type { accessContext } from "@/lib/auth";
import {
  loadDayConflicts,
  loadPersonDays,
} from "@/components/respuestas/person-days";
import { loadAgenda } from "@/lib/agenda/server";
import { postNames, type ConfirmationRow } from "@/lib/confirmations/model";
import {
  loadParticipationCount,
  loadServiceDates,
  loadServiceTeams,
  type ServiceDate,
} from "@/lib/mi-servicio";
import { loadDisponibilidadPending } from "@/lib/respuestas";
import { argentinaDate } from "@/lib/schedule-list";
import {
  companions,
  deskFunctions,
  deskTurn,
  readTurns,
} from "@/lib/service-desk";
import type { StripBlock } from "@/lib/meeting-desk";

type Access = Extract<
  Awaited<ReturnType<typeof accessContext>>,
  { state: "approved" }
>;

// Each date costs its programme: the near ones are the ones planned around.
const DRAWN = 8;
const NAMED = 12;

export type ServiceUpcoming = ServiceDate & {
  post: string | null;
  hours: string | null;
  strip: StripBlock[];
  with: string[];
  /** The reader's own turns, to answer here; empty when unreadable. */
  own: ConfirmationRow[];
  failed: boolean;
};

async function turns(access: Access, id: string) {
  const read = await access.client.rpc("get_meeting_confirmations", {
    p_meeting: id,
  });
  return readTurns(read);
}

async function upcoming(
  access: Access,
  date: ServiceDate,
  personId: string,
  drawn: boolean,
): Promise<ServiceUpcoming> {
  const [read, agenda] = await Promise.all([
    turns(access, date.id),
    // A programme that cannot be read leaves the date without its strip.
    drawn ? loadAgenda(date.id).catch(() => null) : null,
  ]);
  const rows = read ?? [];
  const own = rows.filter((row) => row.personId === personId);
  const teams = own.flatMap((row) => row.teamName ?? []);
  const turn = agenda ? deskTurn(agenda.blocks, teams) : null;
  return {
    ...date,
    own,
    failed: read === null,
    post: postNames(own).join(" y ") || null,
    hours: turn?.hours ?? null,
    strip: turn?.strip ?? [],
    with: companions(agenda?.blocks ?? [], rows, teams, personId),
  };
}

async function availability(access: Access, personId: string) {
  const read = await loadPersonDays(access, personId, true);
  if (!read?.board) return "failed" as const;
  const conflicts = await loadDayConflicts(access, true, read.days);
  return {
    ...read.board,
    from: read.from,
    canAsk: Array.isArray(read.askable?.data) && read.askable.data.length > 0,
    conflicts,
  };
}

/**
 * «Mi servicio» whole, for a computer: the reads of its three tabs, with the
 * same client. `personId` null: the account has no person yet.
 */
export async function loadServiceDesk(access: Access) {
  const { client, orgId, user } = access;
  const today = argentinaDate();
  const profile = await client
    .from("profiles")
    .select("person_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (profile.error) throw new Error("profile");
  const personId = (profile.data?.person_id as string | null) ?? null;
  if (!personId) return { personId: null };
  const [dates, roles, participation, pending, days] = await Promise.all([
    loadServiceDates(client, orgId, today),
    loadServiceTeams(client, personId),
    loadParticipationCount(client, orgId, today),
    loadDisponibilidadPending(client),
    availability(access, personId),
  ]);
  return {
    personId,
    today,
    functions: roles.failed ? null : deskFunctions(roles.teams),
    participation,
    pending,
    availability: days,
    upcoming: dates
      ? await Promise.all(
          dates.upcoming.map((date, index) =>
            upcoming(access, date, personId, index < DRAWN),
          ),
        )
      : null,
    past: dates
      ? await Promise.all(
          dates.past.map(async (date, index) => {
            const rows = index < NAMED ? await turns(access, date.id) : [];
            const own = rows?.filter((row) => row.personId === personId);
            return {
              ...date,
              post: own
                ? postNames(own).join(" y ") || null
                : "No se pudo cargar",
            };
          }),
        )
      : null,
  };
}

export type ServiceDeskData = Awaited<ReturnType<typeof loadServiceDesk>>;
