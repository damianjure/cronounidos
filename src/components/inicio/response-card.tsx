import type { ComponentProps, ReactNode } from "react";
import { InvitationOffers } from "@/components/invitation-offers";
import { ResponsibleProposals } from "@/components/responsible-proposals";
import { RequestRows } from "@/components/request-rows";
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
      <h2>{label}</h2>
      <ResponsibleProposals proposals={proposals} />
      {offers && (
        <InvitationOffers
          offers={offers}
          accepted={accepted}
          lead={!proposals.length}
        />
      )}
      {children}
      <RequestRows requests={requests} />
    </div>
  );
}
