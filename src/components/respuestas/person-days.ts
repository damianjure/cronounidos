import { z } from "zod";
import type { requireAccess } from "@/lib/auth";
import { firstAskableDay } from "@/lib/availability/dates";
import { dayBoard } from "@/lib/availability/day-answers";
import { loadToldDays } from "@/lib/availability/told-days";
import { loadConfirmar } from "@/lib/respuestas";

type Access = Extract<
  Awaited<ReturnType<typeof requireAccess>>,
  { state: "approved" }
>;

const rows = z.array(
  z.object({
    id: z.uuid(),
    person_id: z.uuid(),
    starts_on: z.string(),
    ends_on: z.string(),
    note: z.string().nullable(),
  }),
);
const offeredRows = z.array(
  z.object({ id: z.uuid(), person_id: z.uuid(), day: z.string() }),
);

/**
 * What the calendar of days draws for one person, wherever it is drawn.
 * Null when the absences could not be read; `board` alone is null when the
 * «puedo» could not be read.
 */
export async function loadPersonDays(
  access: Access,
  personId: string,
  mine: boolean,
) {
  // Five independent questions about the same person: one round.
  const [listed, person, offeredRead, told, askable] = await Promise.all([
    access.client.rpc("list_unavailability", { p_person: personId }),
    access.client
      .from("people")
      .select("first_name,last_name")
      .eq("id", personId)
      .maybeSingle(),
    access.client.rpc("list_offered_days", { p_person: personId }),
    // The database only tells each person their own answers.
    mine ? loadToldDays(access.client) : {},
    mine
      ? access.client.rpc("list_askable_teams", { p_org: access.orgId })
      : null,
  ]);
  const days = rows.safeParse(listed.data);
  if (listed.error || !days.success) return null;
  const offered = offeredRows.safeParse(offeredRead.data);
  // The database counts days in UTC: from 21:00 today can no longer be answered.
  const from = firstAskableDay();
  const board =
    !offeredRead.error && offered.success
      ? dayBoard(
          from,
          offered.data.map((o) => o.day),
          days.data,
          told,
        )
      : null;
  return {
    days: days.data,
    from,
    board,
    askable,
    name: person.data
      ? `${person.data.first_name} ${person.data.last_name}`
      : null,
  };
}

/** Turns on a blocked day. Only the person can decline their own turn. */
export async function loadDayConflicts(
  access: Access,
  mine: boolean,
  days: { starts_on: string; ends_on: string }[],
) {
  const assigned =
    mine && days.length
      ? await loadConfirmar(access.client, access.orgId, access.user.id)
      : null;
  const conflicts = (assigned?.meetings ?? []).filter(
    (meeting) =>
      meeting.own.length > 0 &&
      days.some(
        (d) => d.starts_on <= meeting.date && meeting.date <= d.ends_on,
      ),
  );
  return { conflicts, failed: !!assigned?.failed };
}
