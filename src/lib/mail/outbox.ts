import { z } from "zod";
import { mailHtml } from "@/lib/notifications/mail-html";
import {
  sendMail,
  type MailOutcome,
  type MailRpc,
  type MailSummary,
  type mailConfig,
} from "@/lib/feedback/email";
import { MAIL_KINDS, type MailClass, type MailKind } from "@/lib/mail/kinds";

const job = z.strictObject({
  id: z.uuid(),
  leaseToken: z.uuid(),
  recipient: z.string(),
  sender: z.string(),
  origin: z.string(),
  kind: z.string(),
  class: z.enum(["account", "notice", "bulk"]),
  payload: z.unknown(),
});

/** The whole mail: account mail carries no link to the mute list. */
export function outboxMail(
  kind: MailKind,
  payload: unknown,
  origin: string,
  cls: MailClass,
  recipient?: string,
  now?: Date,
) {
  const { subject, text, page } = kind.render(payload, origin, recipient, now);
  const prefs = cls !== "account";
  return {
    subject,
    text: prefs
      ? `${text}\n\nRecibís este correo porque tenés una cuenta en Crono US.\nElegir qué avisos recibir: ${origin}/cuenta?abrir=notificaciones`
      : text,
    html: mailHtml({ ...page, origin, prefs }),
  };
}

// Same loop as processAssignmentEmails. `classes` lets the worker serve account
// mail before the other queues and bulk last; the database caps the day.
export async function processMailOutbox(
  rpc: MailRpc,
  config: NonNullable<ReturnType<typeof mailConfig>>,
  classes: MailClass[],
  limit = 5,
  kinds: Record<string, MailKind> = MAIL_KINDS,
  fetcher: typeof fetch = fetch,
) {
  const claimed = await rpc("claim_mail_emails", {
    p_sender: config.sender,
    p_origin: config.origin,
    p_limit: limit,
    p_classes: classes,
  });
  if (claimed.error) throw new Error("Mail queue unavailable");
  const jobs = z.array(job).max(5).parse(claimed.data);
  const summary: MailSummary = {
    processed: 0,
    accepted: 0,
    deferred: 0,
    failed: 0,
  };
  for (const item of jobs) {
    let result: MailOutcome;
    if (summary.providerBlocked)
      result = { outcome: "provider_blocked", messageId: null };
    else if (
      item.sender.toLowerCase() !== config.sender.toLowerCase() ||
      item.origin !== config.origin
    )
      // Frozen retries never cross a sender/origin or environment cutover.
      result = { outcome: "configuration_changed", messageId: null };
    else {
      let mail: ReturnType<typeof outboxMail> | null = null;
      try {
        const kind = kinds[item.kind];
        // The database class decides; a registry that disagrees is a bug.
        if (kind && kind.class === item.class)
          mail = outboxMail(
            kind,
            item.payload,
            item.origin,
            item.class,
            item.recipient,
          );
      } catch {
        mail = null;
      }
      result = mail
        ? await sendMail(
            { ...item, requestId: item.id },
            mail,
            config.apiKey,
            fetcher,
          )
        : { outcome: "rejected", messageId: null };
    }
    const saved = await rpc("finish_mail_email", {
      p_id: item.id,
      p_lease: item.leaseToken,
      p_outcome: result.outcome,
      p_message_id: result.messageId,
    });
    if (saved.error) throw new Error("Mail acknowledgement unavailable");
    if (result.outcome === "provider_blocked") summary.providerBlocked = true;
    summary.processed++;
    if (["accepted", "duplicate"].includes(result.outcome)) summary.accepted++;
    else if (["rejected", "invalid_recipient"].includes(result.outcome))
      summary.failed++;
    else summary.deferred++;
  }
  return summary;
}
