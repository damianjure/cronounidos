import Link from "next/link";
import {
  offerResultMessage,
  rehearsalResultMessage,
  responsibleResultMessage,
} from "@/lib/invitation-offers";

/** What happened after answering an invitation, on the screen it was answered. */
export function InvitationResults({
  query,
}: {
  query?: { oferta?: string; responsable?: string; ensayo?: string };
}) {
  const responsible = responsibleResultMessage(query?.responsable);
  const rehearsal = rehearsalResultMessage(query?.ensayo);
  const offer = offerResultMessage(query?.oferta);
  return (
    <>
      {responsible ? (
        <div
          className={`notice${responsible.ok ? "" : " error"}`}
          role="status"
        >
          <p>{responsible.text}</p>
          {responsible.links.map((l) => (
            <p key={l.href}>
              <Link className="link-action" href={l.href}>
                {l.label}
              </Link>
            </p>
          ))}
        </div>
      ) : null}
      {rehearsal ? (
        <p className={`notice${rehearsal.ok ? "" : " error"}`} role="status">
          {rehearsal.text}
        </p>
      ) : null}
      {offer ? (
        <p
          className={`notice${/^Acept|^Rechaz/.test(offer) ? "" : " error"}`}
          role="status"
        >
          {offer}
        </p>
      ) : null}
    </>
  );
}
