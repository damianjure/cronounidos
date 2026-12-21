"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { rpcErrorCode } from "@/lib/music/errors";
import { requestList } from "@/lib/music/repertoire";
import { markRequestNoticesRead } from "@/components/requests/mark-notices-read";

const sendInput = z.object({
  meetingId: z.uuid(),
  to: z.string().min(3), // "team:<uuid>" or "user:<uuid>"
  body: z.string().trim().min(1).max(1000),
});
export async function sendRequest(form: FormData) {
  const p = sendInput.safeParse(Object.fromEntries(form));
  const [kind, target] = p.success ? p.data.to.split(":") : [];
  if (
    !p.success ||
    !z.uuid().safeParse(target).success ||
    (kind !== "team" && kind !== "user")
  )
    return redirect("/bandeja?tab=enviado&error=datos");
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { error } = await access.client.rpc("create_request", {
    p_meeting: p.data.meetingId,
    p_to_team: kind === "team" ? target : null,
    p_to_user: kind === "user" ? target : null,
    p_body: p.data.body,
  });
  if (error)
    return redirect(`/bandeja?tab=enviado&error=${rpcErrorCode(error)}`);
  revalidatePath("/bandeja");
  return redirect("/bandeja?tab=enviado&ok=enviado");
}

const answerInput = z.object({
  requestId: z.uuid(),
  text: z.string().trim().min(1).max(2000),
});
export async function answerRequest(form: FormData) {
  const p = answerInput.safeParse(Object.fromEntries(form));
  if (!p.success) return redirect("/bandeja?tab=responder&error=datos");
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { error } = await access.client.rpc("answer_request", {
    p_request: p.data.requestId,
    p_text: p.data.text,
  });
  if (error)
    return redirect(`/bandeja?tab=responder&error=${rpcErrorCode(error)}`);
  // Answering closes the notice that asked for it.
  const list = await access.client.rpc("list_requests");
  const asked = requestList
    .safeParse(list.data)
    .data?.find((r) => r.id === p.data.requestId);
  if (asked)
    await markRequestNoticesRead(
      access.client,
      [asked.meetingId],
      ["request_received"],
    );
  revalidatePath("/bandeja");
  return redirect("/bandeja?tab=responder&ok=respondido");
}
