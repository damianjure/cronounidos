import { createHash, timingSafeEqual } from "node:crypto";
import { adminClient } from "@/lib/supabase/admin";
import { mailConfig, processFeedbackEmails } from "@/lib/feedback/email";
import { processAssignmentEmails } from "@/lib/notifications/assignment-email";
import { processMailOutbox } from "@/lib/mail/outbox";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(request: Request) {
  const secret = process.env.FEEDBACK_WORKER_SECRET;
  const provided = request.headers.get("authorization") ?? "";
  // Authentication is independent of provider configuration and Supabase user
  // roles. No URL/query token, browser cookie or admin role can run the worker.
  if (
    !secret ||
    secret.length < 32 ||
    secret.length > 256 ||
    provided.length > 1024 ||
    !timingSafeEqual(
      createHash("sha256").update(provided).digest(),
      createHash("sha256").update(`Bearer ${secret}`).digest(),
    )
  )
    return Response.json(
      { error: "unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  const feedback = mailConfig(process.env);
  const assignment = mailConfig(process.env, "ASSIGNMENT_EMAIL_ENABLED");
  const outbox = mailConfig(process.env, "MAIL_OUTBOX_ENABLED");
  if (!feedback && !assignment && !outbox)
    return Response.json(
      { error: "email_not_configured" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  try {
    const client = adminClient();
    const rpc = (name: string, args: Record<string, unknown>) =>
      client.rpc(name, args);
    // The five sends that fit in one invocation go in this order: account and
    // security mail, the feedback and assignment notices, the other notices of
    // the second outbox and, last, its bulk mail.
    let left = 5;
    const account = outbox
      ? await processMailOutbox(rpc, outbox, ["account"], left)
      : undefined;
    left -= account?.processed ?? 0;
    // A rejected key or credit stops the run: no queue after it is claimed.
    let blocked = !!account?.providerBlocked;
    const result =
      feedback && left > 0 && !blocked
        ? await processFeedbackEmails(rpc, feedback, fetch, left)
        : { processed: 0, accepted: 0, deferred: 0, failed: 0 };
    left -= result.processed;
    blocked ||= "providerBlocked" in result && !!result.providerBlocked;
    const assignments =
      assignment && left > 0 && !blocked
        ? await processAssignmentEmails(rpc, assignment, left)
        : undefined;
    left -= assignments?.processed ?? 0;
    blocked ||= !!assignments?.providerBlocked;
    const rest =
      outbox && left > 0 && !blocked
        ? await processMailOutbox(rpc, outbox, ["notice", "bulk"], left)
        : undefined;
    return Response.json(
      {
        ...result,
        assignments,
        mail: outbox ? { account, rest } : undefined,
        providerBlocked: blocked || !!rest?.providerBlocked || undefined,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    // Do not log provider bodies, recipients, authorization headers or API keys.
    return Response.json(
      { error: "email_worker_failed" },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
