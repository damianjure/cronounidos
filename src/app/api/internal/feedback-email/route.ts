import { createHash, timingSafeEqual } from "node:crypto";
import { adminClient } from "@/lib/supabase/admin";
import { mailConfig, processFeedbackEmails } from "@/lib/feedback/email";
import { processAssignmentEmails } from "@/lib/notifications/assignment-email";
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
  if (!feedback && !assignment)
    return Response.json(
      { error: "email_not_configured" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  try {
    const client = adminClient();
    const rpc = (name: string, args: Record<string, unknown>) =>
      client.rpc(name, args);
    const result = feedback
      ? await processFeedbackEmails(rpc, feedback)
      : { processed: 0, accepted: 0, deferred: 0, failed: 0 };
    // Both channels share the five sends that fit in one invocation.
    const limit = 5 - result.processed;
    const assignments =
      assignment && limit > 0
        ? await processAssignmentEmails(rpc, assignment, limit)
        : undefined;
    return Response.json(
      { ...result, assignments },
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
