import { AvailabilityDays } from "@/components/respuestas/availability-row";
import type { AvailabilityAskGroup } from "@/lib/availability/requests";

/**
 * «Música te pregunta», answered without leaving Inicio: one card per team,
 * with a row for each day waiting. It goes inside «Para hacer»; the caller
 * passes the groups it shows and counts the rest in its «cosas más» row.
 */
export function AvailabilityAsks({
  groups,
}: {
  groups: AvailabilityAskGroup[];
}) {
  return (
    <>
      {groups.map((group) => (
        <div key={group.team_id} className="panel inicio-ask">
          <AvailabilityDays group={group} home />
        </div>
      ))}
    </>
  );
}
