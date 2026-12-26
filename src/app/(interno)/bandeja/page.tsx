import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { BandejaEnviado } from "@/components/bandeja/enviado";
import { BandejaLeer } from "@/components/bandeja/leer";
import { BandejaNuevo } from "@/components/bandeja/nuevo";
import {
  BandejaHeader,
  parseBandejaTab,
} from "@/components/bandeja/bandeja-header";
import { BandejaCountSync } from "@/components/bandeja/count-badge";
import { RefreshOnBack } from "@/components/bandeja/refresh-on-back";
import { BandejaResponder } from "@/components/bandeja/responder";
import { RevealHash } from "@/components/ui/reveal-hash";
import { InvitationResults } from "@/components/invitation-results";
import { markRequestNoticesRead } from "@/components/requests/mark-notices-read";
import { bandejaList } from "@/lib/bandeja";
import { responderMessages } from "@/lib/bandeja-mensajes";
import { loadBandeja } from "@/lib/bandeja-load";
import { loadUnreadCount } from "@/lib/bandeja-lectura";

export const metadata = { title: "Bandeja" };

export default async function Bandeja({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string | string[];
    notice?: string;
    meeting?: string;
    oferta?: string;
    responsable?: string;
    ensayo?: string;
    ok?: string;
    error?: string;
  }>;
}) {
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const query = await searchParams;
  const tab = parseBandejaTab(query.tab);
  const meeting = z.uuid().safeParse(query.meeting);
  const reader = {
    client: access.client,
    orgId: access.orgId,
    userId: access.user.id,
    // A link to one meeting shows it even if it is past (informative).
    requestedMeeting: meeting.success ? meeting.data : undefined,
  };
  // The tab bar counts «Responder» and «Leer» on every tab, from the same
  // readers as the number in the bar; a failed read shows no number.
  const [load, unread] = await Promise.all([
    loadBandeja(reader),
    loadUnreadCount(access.client, access.orgId, access.user.id).catch(
      () => null,
    ),
  ]);
  if (tab === "responder" && !load.failed.includes("pedidos"))
    // Showing the requests is reading them: their notices stop nagging.
    await markRequestNoticesRead(
      access.client,
      load.requests.map((r) => r.meetingId),
      ["request_received"],
    );
  const pending = load.failed.length ? null : bandejaList(load).length;
  return (
    <>
      <RefreshOnBack />
      <BandejaCountSync pending={pending} unread={unread} />
      <BandejaHeader
        current={tab}
        counts={{ responder: pending, leer: unread }}
        action={<BandejaNuevo access={access} />}
      />
      <InvitationResults query={query} />
      {tab === "responder" && (
        <BandejaResponder
          load={load}
          client={access.client}
          orgId={access.orgId}
          messages={responderMessages(query, load.meetings)}
          noticeId={
            z.uuid().safeParse(query.notice).success ? query.notice : undefined
          }
          noticeMeetingId={meeting.success ? meeting.data : undefined}
        />
      )}
      {tab === "leer" && <BandejaLeer access={access} query={query} />}
      {tab === "enviado" && <BandejaEnviado access={access} query={query} />}
      <RevealHash />
    </>
  );
}
