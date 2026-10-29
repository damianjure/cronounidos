import { z } from "zod";
import type { requireAccess } from "@/lib/auth";
import { rpcErrorCode } from "./errors";

export type AccessClient = Extract<
  Awaited<ReturnType<typeof requireAccess>>,
  { state: "approved" }
>["client"];

const linkInput = z.object({
  meetingId: z.uuid(),
  blockKey: z.uuid(),
  label: z.string().trim().min(1).max(80),
  url: z.string().trim().min(1).max(2048),
});

// Shared by the repertoire and Material screens: one validation and one error
// code («enlace») for a bad link. Returns the meeting id and the error code.
export async function addBlockLink(client: AccessClient, form: FormData) {
  const meetingId = z.uuid().safeParse(form.get("meetingId"));
  const p = linkInput.safeParse({
    meetingId: form.get("meetingId"),
    blockKey: form.get("blockKey"),
    label: form.get("label"),
    url: form.get("url"),
  });
  if (!p.success)
    return {
      meetingId: meetingId.success ? meetingId.data : null,
      error: "enlace",
    };
  const { error } = await client.rpc("add_block_link", {
    p_meeting: p.data.meetingId,
    p_block: p.data.blockKey,
    p_label: p.data.label,
    p_url: p.data.url,
  });
  return {
    meetingId: p.data.meetingId,
    error: error ? rpcErrorCode(error.message) : null,
  };
}
