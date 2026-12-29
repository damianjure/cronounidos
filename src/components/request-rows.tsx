import { shortDayLabel } from "@/lib/home-emphasis";
import { DateTile } from "@/components/date-tile";
import { TapList, TapRow } from "@/components/tap-row";
import type { requestList } from "@/lib/music/repertoire";

/** Requests waiting for an answer: each row opens it in the Bandeja. */
export function RequestRows({
  requests,
}: {
  requests: ReturnType<typeof requestList.parse>;
}) {
  if (!requests.length) return null;
  return (
    <TapList label="Pedidos sin responder">
      {requests.map((request) => (
        <TapRow
          key={request.id}
          href={`/bandeja?tab=responder#pedido-${request.id}`}
          lead={<DateTile date={request.date} />}
          title={request.body}
          detail={`${shortDayLabel(request.date)} · ${request.meetingTitle} · Para ${request.to}`}
        />
      ))}
    </TapList>
  );
}
