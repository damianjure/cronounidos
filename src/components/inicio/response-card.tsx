import type { ComponentProps, ReactNode } from "react";
import { DateTile } from "@/components/date-tile";
import { InvitationOffers } from "@/components/invitation-offers";
import { ResponsibleProposals } from "@/components/responsible-proposals";
import { TapList, TapRow } from "@/components/tap-row";
import type { requestList } from "@/lib/music/repertoire";

export function ResponseCard({
  invitationCount,
  proposals,
  offers,
  accepted,
  requests,
  children,
}: {
  invitationCount: number;
  proposals: ComponentProps<typeof ResponsibleProposals>["proposals"];
  offers: ComponentProps<typeof InvitationOffers>["offers"] | null;
  accepted: number;
  requests: ReturnType<typeof requestList.parse>;
  children: ReactNode;
}) {
  const count = requests.length;
  const label = !count
    ? `${invitationCount} ${invitationCount === 1 ? "invitación" : "invitaciones"}`
    : invitationCount
      ? `${invitationCount + count} respuestas pendientes`
      : `${count} ${count === 1 ? "pedido" : "pedidos"}`;
  return (
    <div className="home-next inicio-respond">
      <p className="home-next-kicker">Te piden una respuesta</p>
      <h3>{label}</h3>
      <ResponsibleProposals proposals={proposals} />
      {offers && <InvitationOffers offers={offers} accepted={accepted} />}
      {children}
      {count > 0 && (
        <TapList label="Pedidos sin responder">
          {requests.map((request) => (
            <TapRow
              key={request.id}
              href={`/pedidos?ver=me-piden#pedido-${request.id}`}
              lead={<DateTile date={request.date} kind="weekday" />}
              title={request.body}
              detail={request.meetingTitle}
            />
          ))}
        </TapList>
      )}
    </div>
  );
}
