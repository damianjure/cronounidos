"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { confirmationSnapshot, expectedRows } from "@/lib/confirmations/model";
import { canRespond, noticeKind } from "@/lib/notifications/model";
const respondInput = z.object({
  noticeId: z.uuid(),
  status: z.enum(["confirmed", "unavailable"]),
});
const noticeRow = z.object({
  id: z.uuid(),
  kind: noticeKind,
  assignment_id: z.uuid().nullable(),
  meeting_id: z.uuid(),
});
function refresh(meetingId?: string) {
  for (const path of ["/avisos", "/inicio", "/confirmaciones"])
    revalidatePath(path);
  if (meetingId) revalidatePath(`/cronograma/${meetingId}/puestos`);
}
// Answers one assignment from its notice through the same contract as
// Confirmaciones: the server reads the current row and sends its version.
export async function respondFromNotice(form: FormData) {
  const parsed = respondInput.safeParse({
    noticeId: form.get("noticeId"),
    status: form.get("status"),
  });
  if (!parsed.success) return redirect("/avisos?error=datos");
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const found = await access.client
    .from("assignment_notifications")
    .select("id,kind,assignment_id,meeting_id")
    .eq("id", parsed.data.noticeId)
    .maybeSingle();
  const notice = noticeRow.safeParse(found.data);
  if (
    found.error ||
    !notice.success ||
    !notice.data.assignment_id ||
    !canRespond(notice.data.kind)
  )
    return redirect("/avisos?error=datos");
  const { meeting_id: meetingId, assignment_id: assignmentId } = notice.data;
  const current = await access.client.rpc("get_meeting_confirmations", {
    p_meeting: meetingId,
  });
  const snapshot = confirmationSnapshot.safeParse(current.data);
  const row = snapshot.success
    ? snapshot.data.assignments.find((item) => item.id === assignmentId)
    : undefined;
  if (!row) return redirect("/avisos?error=vigente");
  const { error } = await access.client.rpc("respond_assignments", {
    p_meeting: meetingId,
    p_person: row.personId,
    p_status: parsed.data.status,
    p_expected: expectedRows([row]),
  });
  if (error)
    return redirect(
      `/avisos?error=${error.message.includes("conflict") ? "conflicto" : "guardar"}`,
    );
  await access.client
    .from("assignment_notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", notice.data.id);
  refresh(meetingId);
  return redirect(`/avisos?ok=${parsed.data.status}`);
}
export async function markAllNoticesRead() {
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  await access.client
    .from("assignment_notifications")
    .update({ read_at: new Date().toISOString() })
    .is("read_at", null);
  refresh();
  return redirect("/avisos");
}
