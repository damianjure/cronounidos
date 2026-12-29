import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { BandejaEnviado, loadEnviado } from "@/components/bandeja/enviado";
import { BandejaLeer } from "@/components/bandeja/leer";
import { BandejaNuevo, loadNuevo } from "@/components/bandeja/nuevo";
import {
  BandejaHeader,
  parseBandejaTab,
} from "@/components/bandeja/bandeja-header";
import { BandejaCountSync } from "@/components/bandeja/count-badge";
import { RefreshOnBack } from "@/components/bandeja/refresh-on-back";
import { loadFeedbackHistory } from "@/components/bandeja/feedback";
import { BandejaResponder } from "@/components/bandeja/responder";
import { RevealHash } from "@/components/ui/reveal-hash";
import { InvitationResults } from "@/components/invitation-results";
import { warm } from "@/components/meeting/warm-tabs";
import { markRequestNoticesRead } from "@/components/requests/mark-notices-read";
import { bandejaList } from "@/lib/bandeja";
import { responderMessages } from "@/lib/bandeja-mensajes";
import { loadBandeja } from "@/lib/bandeja-load";
import { loadLeerData, unreadCount } from "@/lib/bandeja-lectura";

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
    dateChanges: tab === "responder",
  };
  // Asked now and awaited where each one is drawn: none depends on the list.
  const leerRead = loadLeerData(access.client, access.orgId, access.user.id);
  const nuevoRead = loadNuevo(access);
  const enviadoRead = tab === "enviado" ? loadEnviado(access) : null;
  const historyRead =
    tab === "responder"
      ? loadFeedbackHistory(access.client, access.orgId)
      : undefined;
  for (const read of [leerRead, nuevoRead, enviadoRead, historyRead])
    if (read) warm(read);
  // The tab bar counts «Responder» and «Leer» on every tab, from the same
  // readers as the number in the bar; a failed read shows no number.
  const [load, unread] = await Promise.all([
    loadBandeja(reader),
    leerRead.then(unreadCount).catch(() => null),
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
        action={<BandejaNuevo access={access} read={nuevoRead} />}
      />
      <InvitationResults query={query} />
      {tab === "responder" && (
        <BandejaResponder
          load={load}
          client={access.client}
          orgId={access.orgId}
          history={historyRead}
          messages={responderMessages(query, load.meetings)}
          noticeId={
            z.uuid().safeParse(query.notice).success ? query.notice : undefined
          }
          noticeMeetingId={meeting.success ? meeting.data : undefined}
        />
      )}
      {tab === "leer" && (
        <BandejaLeer access={access} query={query} data={leerRead} />
      )}
      {enviadoRead && (
        <BandejaEnviado access={access} query={query} read={enviadoRead} />
      )}
      <RevealHash />
    </>
  );
}
