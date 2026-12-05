"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { confirmationSnapshot, expectedRows } from "@/lib/confirmations/model";
import { canRespond, noticeKind } from "@/lib/notifications/model";
import { logEvent } from "@/lib/log";

async function markRead(
  operation: "one" | "all",
  write: () => PromiseLike<{ error: unknown }>,
) {
  try {
    const result = await write();
    if (!result.error) return true;
  } catch {
    /* The answer may already be committed; never repeat it here. */
  }
  logEvent("warn", "notice_read_failed", { operation });
  return false;
}
const respondInput = z.object({
  noticeId: z.uuid(),
  status: z.enum(["confirmed", "unavailable"]),
  reason: z.string().trim().max(300).optional(),
});
const noticeRow = z.object({
  id: z.uuid(),
  kind: noticeKind,
  assignment_id: z.uuid().nullable(),
  meeting_id: z.uuid(),
});
type NoticeAccess = Extract<
  Awaited<ReturnType<typeof requireAccess>>,
  { state: "approved" }
>;
type Notice = z.infer<typeof noticeRow> & { assignment_id: string };
// Reads one notice the caller can see and requires it to be about an
// assignment of an accepted kind; anything else is null (callers go back with error=datos).
async function loadNotice(
  access: NoticeAccess,
  noticeId: string,
  acceptKind: (kind: z.infer<typeof noticeKind>) => boolean,
): Promise<Notice | null> {
  const found = await access.client
    .from("assignment_notifications")
    .select("id,kind,assignment_id,meeting_id")
    .eq("id", noticeId)
    .maybeSingle();
  const notice = noticeRow.safeParse(found.data);
  if (
    found.error ||
    !notice.success ||
    !notice.data.assignment_id ||
    !acceptKind(notice.data.kind)
  )
    return null;
  return { ...notice.data, assignment_id: notice.data.assignment_id };
}
function refresh(meetingId?: string) {
  for (const path of ["/avisos", "/inicio", "/confirmaciones"])
    revalidatePath(path);
  if (meetingId) revalidatePath(`/cronograma/${meetingId}/personas`);
}
// Answers one assignment from its notice through the same contract as
// Confirmaciones: the server reads the current row and sends its version.
export async function respondFromNotice(form: FormData) {
  // The answer comes back to the view it was given from.
  const back = form.get("ver") === "todos" ? "/avisos?ver=todos&" : "/avisos?";
  const parsed = respondInput.safeParse({
    noticeId: form.get("noticeId"),
    status: form.get("status"),
    reason: form.get("reason") || undefined,
  });
  if (!parsed.success)
    return redirect(
      form.get("status") === "unavailable"
        ? `${back}error=motivo`
        : `${back}error=datos`,
    );
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const notice = await loadNotice(access, parsed.data.noticeId, canRespond);
  if (!notice) return redirect(`${back}error=datos`);
  const { meeting_id: meetingId, assignment_id: assignmentId } = notice;
  const current = await access.client.rpc("get_meeting_confirmations", {
    p_meeting: meetingId,
  });
  const snapshot = confirmationSnapshot.safeParse(current.data);
  const row = snapshot.success
    ? snapshot.data.assignments.find((item) => item.id === assignmentId)
    : undefined;
  if (!row) return redirect(`${back}error=vigente`);
  const { error } = await access.client.rpc("respond_assignments", {
    p_meeting: meetingId,
    p_person: row.personId,
    p_status: parsed.data.status,
    p_expected: expectedRows([row]),
    p_reason: parsed.data.status === "unavailable" ? parsed.data.reason : null,
  });
  if (error)
    return redirect(
      `${back}error=${error.message.includes("conflict") ? "conflicto" : "guardar"}`,
    );
  const marked = await markRead("one", () =>
    access.client
      .from("assignment_notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", notice.id),
  );
  refresh(meetingId);
  return redirect(
    `${back}ok=${parsed.data.status}${marked ? "" : "&error=lectura-parcial"}`,
  );
}
export async function markAllNoticesRead() {
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const marked = await markRead("all", () =>
    access.client
      .from("assignment_notifications")
      .update({ read_at: new Date().toISOString() })
      .is("read_at", null),
  );
  refresh();
  return redirect(marked ? "/avisos?ok=leidos" : "/avisos?error=lectura");
}

const swapInput = z.object({
  noticeId: z.uuid(),
  personId: z.uuid(),
  note: z
    .string()
    .transform((value) => value.trim() || null)
    .refine((value) => !value || value.length <= 300),
});
// The assigned person proposes a teammate; whoever can staff decides.
export async function requestSwapFromNotice(form: FormData) {
  const parsed = swapInput.safeParse({
    noticeId: form.get("noticeId"),
    personId: form.get("personId"),
    note: String(form.get("note") ?? ""),
  });
  if (!parsed.success) return redirect("/avisos?error=datos");
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const notice = await loadNotice(access, parsed.data.noticeId, canRespond);
  if (!notice) return redirect("/avisos?error=datos");
  const { error } = await access.client.rpc("request_swap", {
    p_assignment: notice.assignment_id,
    p_person: parsed.data.personId,
    p_note: parsed.data.note,
  });
  if (error)
    return redirect(
      `/avisos?error=${
        error.message.includes("already pending")
          ? "cambio-pendiente"
          : error.message.includes("Invalid swap")
            ? "vigente"
            : "datos"
      }`,
    );
  refresh(notice.meeting_id);
  return redirect("/avisos?ok=cambio");
}
export async function decideSwapFromNotice(form: FormData) {
  const noticeId = z.uuid().safeParse(form.get("noticeId"));
  const decision = z
    .enum(["approve", "reject"])
    .safeParse(form.get("decision"));
  if (!noticeId.success || !decision.success)
    return redirect("/avisos?error=datos");
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const notice = await loadNotice(
    access,
    noticeId.data,
    (kind) => kind === "planner_swap_request",
  );
  if (!notice) return redirect("/avisos?error=datos");
  const pending = await access.client
    .from("swap_requests")
    .select("id")
    .eq("assignment_id", notice.assignment_id)
    .eq("status", "pending")
    .maybeSingle();
  if (pending.error || !pending.data) return redirect("/avisos?error=resuelto");
  const { error } = await access.client.rpc("decide_swap", {
    p_request: pending.data.id,
    p_approve: decision.data === "approve",
  });
  if (error)
    return redirect(
      `/avisos?error=${
        error.message.includes("Person unavailable")
          ? "disponibilidad"
          : error.message.includes("stale") ||
              error.message.includes("not pending")
            ? "resuelto"
            : "guardar"
      }`,
    );
  refresh(notice.meeting_id);
  return redirect(
    `/avisos?ok=${decision.data === "approve" ? "aprobado" : "rechazado"}`,
  );
}
